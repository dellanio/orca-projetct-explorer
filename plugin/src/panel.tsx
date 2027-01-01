import {
  atom, read, set, update, plugin, on, type PanelContext, type TreeItem, type IconName,
  Box, Row, Grid, Button, IconButton, Input, Select, Tree, Text, EmptyState, Spinner, Separator,
  List, ListItem, Badge, type Tone
} from 'orca'
import {
  activity, categories, labels, projectView, toggle,
  type Preferences, type Front, type Category, type VisibleProject
} from './model'
import type { Snapshot } from './protocol'
import { mesaSection, setupMesa } from './mesa-panel'
import { filterPill, isOpen as sectionOpen, mark, sectionHeader, showSection, tag } from './layout'

const prefs = atom<Preferences>('prefs',{favorites:[], expanded:[], categories:{}},{persist:'plugin'})
const mode = atom('mode','tree',{persist:'plugin'})
const status = atom('status','all',{persist:'plugin'})
const starred = atom(false)
const search = atom('')
const selected = atom('')
// Search and status start open. Favorites alone start from the saved tree.
// Overrides last only for this result set, never leaking into normal expansion.
const filteredExpansion = atom<Record<string,boolean>>({})
const data = atom<Snapshot | null>(null)
const notice = atom('')
const busy = atom(false)
const limit = atom(100)
const treeVersion = atom(0)
let reload = async () => {}

function treeExpansion() {
  const auto=!!read(search).trim() || read(status)!=='all'
  const filtered=auto || read(starred)
  const overrides=read(filteredExpansion)
  const saved=new Set(read(prefs).expanded)
  const isOpen=(key:string)=>overrides[key] ?? (auto || saved.has(key))
  function change(keys:Set<string>,yes:boolean) {
    if (filtered) update(filteredExpansion,values=>{
      const next={...values}
      for(const key of keys) next[key]=yes
      return next
    })
    else update(prefs,p=>({...p,expanded:yes
      ? [...new Set([...p.expanded,...keys])]
      : p.expanded.filter(key=>!keys.has(key))}))
  }
  return {auto,filtered,isOpen,change}
}

export function setup(ctx: PanelContext) {
  let queued = false
  let current: Promise<void> | undefined
  // Coalesce workspace updates without racing slower replies or polling.
  reload = () => {
    if (current) { queued = true; return current }
    set(busy,true)
    const fetch = async () => {
      do {
        queued = false
        try {
          const result = await plugin.request('catalog',undefined,{signal:ctx.signal,timeoutMs:90000})
          if (!ctx.signal.aborted) {
            // Keep the selected leaf visible if a new workspace adds a tree level.
            const key = read(selected)
            const before = read(data)
            if (before && key.startsWith('r:') && read(mode)==='tree') {
              for (const project of result.projects) {
                const row=project.rows.find(r=>'r:'+r.id===key)
                if (!row || new Set(project.rows.map(r=>r.workspace)).size<2) continue
                const prev=before.projects.find(p=>p.id===project.id)
                if(prev && new Set(prev.rows.map(r=>r.workspace)).size===1) {
                  const state=treeExpansion()
                  const category=read(prefs).categories[project.id] || prev.category
                  if (!state.isOpen('c:'+category) || !state.isOpen('p:'+project.id)) continue
                  state.change(new Set(['w:'+row.workspace]),true)
                  update(treeVersion,n=>n+1)
                }
              }
            }
            set(data,result)
          }
        } catch {
          if (!ctx.signal.aborted) set(notice,'Não foi possível atualizar. Tente novamente.')
        }
      } while (queued && !ctx.signal.aborted)
    }
    current = fetch().finally(()=>{current=undefined; if(!ctx.signal.aborted) set(busy,false)})
    return current
  }
  ctx.subscriptions.push(
    on('workspace.created',reload), on('workspace.removed',reload), on('workspace.changed',reload),
    on('agent.status.changed',event=>{
      const snap = read(data)
      if (!snap || !event.terminalId) return void reload()
      const workspace = event.workspaceListId ?? event.workspaceId
      let found = false
      const projects = snap.projects.map(p => ({...p, rows:p.rows.map(row=>{
        if (row.terminal !== event.terminalId || (workspace && workspace !== row.workspace)) return row
        found = true
        if (row.at > event.receivedAt) return row
        const state = event.state === 'blocked' ? 'waiting' : event.state
        const failed = state === 'done' && event.mainAgent?.state === 'done' && event.mainAgent.outcome === 'failure'
        return {...row, state, failed, at:event.receivedAt, title:event.title?.trim() || row.title}
      })}))
      if (found) set(data,{...snap,projects})
      if (!found || current) void reload()
    })
  )
  void reload()
  setupMesa(ctx)
}

let navigation = 0
async function focus(row: Front) {
  const request = ++navigation
  set(notice,'')
  try {
    const {result} = await plugin.request('focus',{workspace:row.workspace, ...(row.terminal ? {terminal:row.terminal} : {})})
    if (request !== navigation) return
    if (result === 'missed') set(notice,'O foco não mudou. Atualize e tente novamente.')
    if (result === 'workspace') set(notice,row.state === 'empty' ? 'Workspace aberto.' : 'Workspace aberto. Escolha o chat no Orca.')
  } catch {
    if (request === navigation) set(notice,'Destino indisponível. Atualize a lista.')
  }
}

const icons: Record<Category,IconName> = {
  Games:'rocket', Sistemas:'blocks', Sites:'globe', Ferramentas:'wrench', Automações:'zap', 'A classificar':'layers'
}
const stateIcons: Record<Front['state'],IconName> = {waiting:'bell',working:'activity',done:'check',empty:'folder',unknown:'info'}
const short = (value:string,max=90) => value.length>max ? value.slice(0,max-1)+'…' : value
const tones:Record<string,Tone> = {waiting:'warning',working:'accent',done:'success',favorites:'warning',failed:'danger'}
const stateLabel = (r:Front) => r.failed?'Falha confirmada':r.state==='unknown'?'Indisponível':labels[r.state]
const stateText = (r:Front) => <Box direction="row" gap="xs" shrink={false}>
  {r.state==='working'&&!r.failed?mark('pulse'):null}
  <Text size="xs" weight="medium" muted={r.state==='empty'||r.state==='unknown'}
    tone={r.failed?'danger':tones[r.state] || 'neutral'}>{stateLabel(r)}</Text>
</Box>
const fronts = (rows:Front[]) => rows.filter(r=>r.state!=='empty' && r.state!=='unknown').length
const quantity = (n:number,one:string,many:string) => n+' '+(n===1?one:many)

function resetView() {
  set(filteredExpansion,{})
  set(selected,'')
  set(limit,100)
  set(notice,'')
}

export default function Panel() {
  const snapshot = read(data)
  const pref = read(prefs)
  const filter = read(status)
  const query = read(search)
  const favorites = read(starred)
  const isActivity = read(mode)==='activity'
  const {auto,filtered,isOpen,change}=treeExpansion()
  const {counts,projects} = projectView(snapshot?.projects ?? [],pref,query,filter,favorites)
  const items: TreeItem[] = []
  const targets = new Map<string,Front>()
  const owners = new Map<string,VisibleProject>()
  const summaries = new Map<string,{count:string,waiting:number,name:string}>()
  const expanded:string[] = []
  const open = (key:string) => {
    const yes = isOpen(key)
    if (yes) expanded.push(key)
    return yes
  }
  const leaf = (p:VisibleProject,r:Front):TreeItem => {
    const key='r:'+r.id
    owners.set(key,p)
    targets.set(key,r)
    const emptyGroup = !isActivity && p.workspaceCount>1 && r.state==='empty'
    return {key,label:emptyGroup?'Abrir workspace':short(r.title),icon:r.failed?'error':r.state==='working'?'agent':stateIcons[r.state]}
  }
  const projectNode = (p:VisibleProject):TreeItem => {
    const key='p:'+p.id
    owners.set(key,p)
    const showing=fronts(p.rows)
    const count=auto && showing!==p.total && showing>0 ? showing+' de '+p.total :
      p.workspaceCount>1 ? quantity(p.workspaceCount,'workspace','workspaces') :
      p.total ? quantity(p.total,'frente','frentes') :
      p.partial || p.rows[0]?.state==='unknown'?'Indisponível':'Sem sessão'
    const waiting=(auto?p.rows.filter(r=>r.state==='waiting').length:p.pending)
    summaries.set(key,{count,waiting,name:p.name})
    const node:TreeItem={key,label:short(p.name,65),icon:p.favorite?'star':'folder'}
    if (p.rows.length) {
      if (!open(key)) node.hasChildren=true
      else if (p.workspaceCount===1) node.children=p.rows.map(row=>leaf(p,row))
      else node.children=p.groups.map(group=>{
        const workspaceKey='w:'+group.id
        owners.set(workspaceKey,p)
        const empty=group.rows.every(row=>row.state==='empty')
        const count=empty?'Sem sessão':fronts(group.rows)?quantity(fronts(group.rows),'frente','frentes'):'Indisponível'
        summaries.set(workspaceKey,{count,waiting:group.rows.filter(r=>r.state==='waiting').length,name:group.name})
        return {key:workspaceKey,label:short(group.name,55),icon:'branch',
          ...(open(workspaceKey)?{children:group.rows.map(row=>leaf(p,row))}:{hasChildren:true})}
      })
    }
    return node
  }
  let more = false
  if (isActivity) {
    const ordered=activity(projects)
    const size=read(limit)
    for(const {project,row} of ordered.slice(0,size)) items.push(leaf(project,row))
    more=ordered.length>size
    if(!more) for(const p of projects) if(!p.rows.length) items.push(projectNode(p))
  } else {
    for(const cat of categories){
      const group=projects.filter(p=>p.category===cat)
      if(!group.length) continue
      const key='c:'+cat
      const waiting=group.reduce((sum,p)=>sum+(auto?p.rows.filter(r=>r.state==='waiting').length:p.pending),0)
      const show=open(key)
      const label=cat.toLocaleUpperCase('pt-BR')+(waiting&&!show?' · '+group.length:'')
      summaries.set(key,{count:quantity(group.length,'projeto','projetos'),waiting,name:cat})
      items.push({key,label,icon:icons[cat],...(show?{children:group.map(projectNode)}:{hasChildren:true})})
    }
  }
  function toggleNode({key,expanded:yes}:{key:string;expanded:boolean}) {
    change(new Set([key]),yes)
  }
  function toggleAll(yes:boolean) {
    if (!projects.length) return
    // Closed nodes are lazy. Walk the filtered model, not just the rendered items.
    const keys=new Set<string>()
    for (const p of projects) {
      keys.add('c:'+p.category)
      if (p.rows.length) keys.add('p:'+p.id)
      if (p.workspaceCount>1) for (const group of p.groups) keys.add('w:'+group.id)
    }
    change(keys,yes)
    update(treeVersion,n=>n+1)
  }
  function choose({key}:{key:string}) {
    set(selected,key)
    set(notice,'')
    const row=targets.get(key)
    if(row) return focus(row)
  }
  function activate({key}:{key:string}) {
    if (targets.has(key)) return choose({key})
    if (key.startsWith('c:') || owners.get(key)?.rows.length) toggleNode({key,expanded:!expanded.includes(key)})
  }
  const current=read(selected)
  const owner=owners.get(current)
  const picked=targets.get(current)
  const filterButton=(key:string,title:string,count:number,icon:IconName)=>{
    const active=key==='favorites'?favorites:key===filter
    const label=key==='waiting'&&count>=10?'Aguardando':key==='working'&&count>=100?'Em curso':title
    return filterPill({id:'filter:'+key,list:title+' no catálogo',label,count,active,tone:tones[key],icon,
      lead:key==='working'?mark('pulse'):key==='favorites'?mark('star'):undefined,
      onPress:()=>{
        if(key==='favorites') set(starred,!favorites)
        else set(status,active?'all':key)
        resetView()
      }})
  }
  // Tree owns keyboard navigation, expansion and selection. Its descriptions
  // shrink with the title, so reserve a separate column for the status of each
  // visible row. Orca 1.4.309 uses h-7 (28 CSS px), including at app zoom.
  const visible:TreeItem[]=[]
  function collect(nodes:readonly TreeItem[]) {
    for(const node of nodes){visible.push(node); if(node.children)collect(node.children)}
  }
  collect(items)
  const count=projects.reduce((sum,p)=>sum+fronts(p.rows),0)
  const showInfo=(key:string)=>{set(selected,key);set(notice,'')}
  const railRow=({key}:TreeItem)=>{
    const row=targets.get(key)
    const summary=summaries.get(key)
    const cat=key.startsWith('c:')
    const pending=summary?.waiting||0
    const active=current===key
    return <Box key={'status:'+key} height={28} shrink={false} justify="center" background={active?'muted':'none'}>
      {row?<List><ListItem key={'details:'+key} current={active} onPress={()=>showInfo(key)}>
        <Box direction="row" justify="end">{stateText(row)}</Box>
      </ListItem></List>:summary?<Box direction="row" justify="end" gap="xs" paddingX="xs">
        {cat&&(!pending||expanded.includes(key))?<Text size="xs" muted>{summary.count}</Text>:null}
        {pending && !expanded.includes(key)?<Badge tone="warning">{pending} à espera</Badge>:
          !cat?<Text size="xs" muted>{summary.count}</Text>:null}
        {key.startsWith('p:')?<IconButton size="xs" icon="more" label={'Detalhes de '+short(summary.name,150)}
          tooltip={short(summary.name,220)} onPress={()=>showInfo(key)}/>:null}
      </Box>:null}
    </Box>
  }
  const tree=()=><Tree key={isActivity?'activity':(filtered?'filtered:'+query+filter+favorites:'tree')+':'+read(treeVersion)} label="Explorador" items={items} expanded={expanded} maxHeight="none"
    selected={owner?current:undefined} onToggle={toggleNode} onSelect={choose} onAction={activate}/>
  // Never exceed the host render budget with thousands of separate controls.
  const dense=visible.length>250
  if(dense)for(const item of visible) {
    const row=targets.get(item.key), summary=summaries.get(item.key)
    if(row){
      item.label=stateLabel(row)+' · '+item.label
      item.icon=row.failed?'error':stateIcons[row.state]
    } else if(summary){
      item.description=summary.waiting?summary.waiting+' à espera':summary.count
    }
  }
  const localBody=()=><Box grow minHeight={0} gap="xs">
    <Grid columns={2} gap="xs">
      {filterButton('waiting','Precisa de você',counts.waiting,'bell')}
      {filterButton('working','Trabalhando',counts.working,'activity')}
      {filterButton('done','Finalizados',counts.done,'check')}
      {filterButton('favorites','Favoritos',counts.favorites,'star')}
    </Grid>
    {counts.failed>0 || filter==='failed' ? filterButton('failed','Problemas',counts.failed,'error'):null}
    <Box direction="row" justify="between">
      <Row gap="xs">
      <Button size="xs" variant={!isActivity?'solid':'ghost'} tone="accent" icon="layers"
        onPress={()=>{set(mode,'tree');resetView()}}>Projetos</Button>
      <Button size="xs" variant={isActivity?'solid':'ghost'} tone="accent" icon="activity"
        onPress={()=>{set(mode,'activity');resetView()}}>Atividade</Button>
      </Row>
      <Row gap="xs">
      {!isActivity ? <IconButton label="Expandir todos" tooltip="Expandir todos" icon="add" variant="ghost" size="xs"
        onPress={()=>toggleAll(true)}/>:null}
      {!isActivity ? <IconButton label="Retrair todos" tooltip="Retrair todos" icon="remove" variant="ghost" size="xs"
        onPress={()=>toggleAll(false)}/>:null}
      <IconButton label="Atualizar" icon="refresh" disabled={read(busy)} variant="ghost" size="xs"
        onPress={()=>{set(notice,'');return reload()}}/>
      </Row>
    </Box>
    <Box direction="row" justify="between" wrap>
      <Text size="xs" muted>{quantity(projects.length,'projeto','projetos')} · {quantity(count,'frente','frentes')}</Text>
      {filtered ? <Button variant="ghost" size="xs" icon="close" onPress={()=>{
      set(search,'');set(status,'all');set(starred,false);resetView()
    }}>Limpar filtros</Button>:null}
    </Box>
    <Separator/>
    {snapshot?.warnings.map(w=><Text tone="warning" size="xs">{w}</Text>)}
    {read(notice)?<Text size="sm" tone="accent">{read(notice)}</Text>:null}
    {read(busy)&&!snapshot?<Spinner label="Carregando projetos"/>:null}
    <Box scroll="y" grow minHeight={0} gap="xs">
      {items.length ? dense ? tree() : isActivity?<List label="Atividade">{items.map(item=>{
        const row=targets.get(item.key),p=owners.get(item.key)!
        return <ListItem key={item.key} current={current===item.key} onPress={()=>choose(item)}>
          <Box direction="row" justify="between" gap="xs">
            <Text weight="medium" truncate>{item.label}</Text>{row?stateText(row):null}
          </Box>
          <Text size="xs" muted truncate>{row?[p.name,p.workspaceCount>1?row.workspaceName:'',row.environment].filter(Boolean).join(' / '):summaries.get(item.key)?.count}</Text>
        </ListItem>
      })}</List>:<Box direction="row" align="stretch" shrink={false} gap="xs">
          <Box grow minWidth={0} width={0}>{tree()}</Box>
          <Box width={1} shrink={false}>{visible.map(item=><Box key={'guide:'+item.key} height={28} shrink={false}>
            {item.key.startsWith('c:')?null:<Separator orientation="vertical"/>}
          </Box>)}</Box>
          <Box shrink={false}>{visible.map(railRow)}</Box>
        </Box>:
        snapshot?<EmptyState title={snapshot.projects.length?'Nenhum resultado':'Nenhum projeto disponível'} icon="folder"/>:null}
      {more?<Button variant="ghost" onPress={()=>update(limit,n=>n+100)}>Mostrar mais</Button>:null}
    </Box>
    {owner?<Box gap="xs">
      <Separator/>
      <Box maxHeight={110} scroll="y">
        {picked?<Text size="sm">{short(picked.title,4000)}</Text>:null}
        {picked?<Text size="xs" muted>{[picked.workspaceName,picked.environment,stateLabel(picked)].filter(Boolean).join(' · ')}</Text>:null}
        {current.startsWith('w:')?<Text size="sm">{summaries.get(current)?.name}</Text>:null}
      </Box>
      <Row gap="xs">
        <IconButton icon="star" label={owner.favorite?'Remover favorito':'Favoritar projeto'}
          tone={owner.favorite?'warning':'neutral'} variant="ghost"
          onPress={()=>update(prefs,p=>({...p,favorites:toggle(p.favorites,owner.id)}))}/>
        <Box grow><Text truncate>{short(owner.name,160)}</Text></Box>
        <IconButton label="Fechar detalhes" icon="close" size="xs" onPress={()=>set(selected,'')}/>
      </Row>
      <Select label="Categoria" labelHidden value={pref.categories[owner.id] || 'auto'}
        options={[{value:'auto',label:'Automática · '+snapshot?.projects.find(p=>p.id===owner.id)?.category},...categories.map(c=>({value:c,label:c}))]}
        onChange={value=>{
          const overrides={...pref.categories}
          if(value==='auto') delete overrides[owner.id]
          else overrides[owner.id]=value as Category
          const cat=overrides[owner.id] || snapshot?.projects.find(p=>p.id===owner.id)?.category
          set(prefs,{...pref,categories:overrides,expanded:[...new Set([...pref.expanded,'c:'+cat])]})
        }}/>
    </Box>:null}
  </Box>
  const local=sectionOpen('local')
  const total=snapshot?.projects.length ?? 0
  const summary=<Box direction="row" wrap gap="xs">
    {counts.waiting?tag(counts.waiting+' à espera','warning'):null}
    {tag(counts.working+' trabalhando · '+quantity(total,'projeto','projetos'))}
  </Box>
  return <Box height="100%" gap="sm">
    <Input type="search" label="Buscar projetos e conversas" labelHidden placeholder="Buscar projetos e conversas"
      value={query} onChange={value=>{set(search,value); resetView(); if(value) showSection('local',true)}} />
    <Box border radius="lg" padding="xs" gap="xs" grow={local} shrink={local} minHeight={0}>
      {sectionHeader('local',snapshot?summary:null)}
      {local?localBody():null}
    </Box>
    {mesaSection()}
  </Box>
}
