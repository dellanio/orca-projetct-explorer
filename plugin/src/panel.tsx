import {
  atom, read, set, update, plugin, on, type PanelContext, type TreeItem, type IconName,
  Box, Row, Grid, Button, IconButton, Input, Select, Tree, Text, EmptyState, Spinner, Separator
} from 'orca'
import {
  activity, categories, labels, projectView, toggle,
  type Preferences, type Front, type Category, type VisibleProject
} from './model'
import type { Snapshot } from './protocol'

const prefs = atom<Preferences>('prefs',{favorites:[], expanded:[], categories:{}},{persist:'plugin'})
const mode = atom('mode','tree',{persist:'plugin'})
const status = atom('status','all',{persist:'plugin'})
const starred = atom(false)
const search = atom('')
const selected = atom('')
const folded = atom<string[]>([])
const data = atom<Snapshot | null>(null)
const notice = atom('')
const busy = atom(false)
const limit = atom(100)
const treeVersion = atom(0)
let reload = async () => {}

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
            if (before && key.startsWith('r:')) {
              for (const project of result.projects) {
                const row=project.rows.find(r=>'r:'+r.id===key)
                if (!row || new Set(project.rows.map(r=>r.workspace)).size<2) continue
                const prev=before.projects.find(p=>p.id===project.id)
                if(prev && new Set(prev.rows.map(r=>r.workspace)).size===1) {
                  update(prefs,p=>({...p,expanded:[...new Set([...p.expanded,'w:'+row.workspace])]}))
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
const pending = (n:number) => n ? ' · '+n+' aguardando' : ''

function resetView() {
  set(folded,[])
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
  const auto = !!query.trim() || filter!=='all'
  const {counts,projects} = projectView(snapshot?.projects ?? [],pref,query,filter,favorites)
  const items: TreeItem[] = []
  const targets = new Map<string,Front>()
  const owners = new Map<string,VisibleProject>()
  const expanded:string[] = []
  const open = (key:string) => {
    const yes = auto ? !read(folded).includes(key) : pref.expanded.includes(key)
    if (yes) expanded.push(key)
    return yes
  }
  const leaf = (p:VisibleProject,r:Front):TreeItem => {
    const key='r:'+r.id
    owners.set(key,p)
    targets.set(key,r)
    const state = r.failed ? 'Falha confirmada' : labels[r.state]
    const context = isActivity ? [p.name,p.workspaceCount>1?r.workspaceName:''].filter(Boolean).join(' / ') : ''
    const emptyGroup = !isActivity && p.workspaceCount>1 && r.state==='empty'
    return {key,label:emptyGroup?'Abrir workspace':short(r.title),icon:r.failed?'error':stateIcons[r.state],
      description:[state,context && short(context,35),r.environment].filter(Boolean).join(' · ')}
  }
  const projectNode = (p:VisibleProject):TreeItem => {
    const key='p:'+p.id
    owners.set(key,p)
    const description = p.workspaceCount>1 ? p.workspaceCount+' workspaces' :
      p.rows.length ? p.total ? String(p.total)+(p.total===1?' frente':' frentes') : labels[p.rows[0].state]
      : p.partial ? 'Dados incompletos' : 'Sem sessão'
    const node:TreeItem={key,label:short(p.name,65)+pending(p.pending),icon:p.favorite?'star':'folder',description}
    if (p.rows.length) {
      if (!open(key)) node.hasChildren=true
      else if (p.workspaceCount===1) node.children=p.rows.map(row=>leaf(p,row))
      else node.children=p.groups.map(group=>{
        const workspaceKey='w:'+group.id
        owners.set(workspaceKey,p)
        const empty=group.rows.every(row=>row.state==='empty')
        const info=empty?'Sem sessão':group.pending?group.pending+' aguardando':undefined
        return {key:workspaceKey,label:short(group.name,55),description:info,icon:'branch',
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
      const label=cat+' · '+group.length+pending(group.reduce((sum,p)=>sum+p.pending,0))
      items.push({key,label,icon:icons[cat],...(open(key)?{children:group.map(projectNode)}:{hasChildren:true})})
    }
  }
  function toggleNode({key,expanded:yes}:{key:string;expanded:boolean}) {
    const change=(list:string[],include:boolean)=>include?[...new Set([...list,key])]:list.filter(i=>i!==key)
    if (auto) update(folded,list=>change(list,!yes))
    else update(prefs,p=>({...p,expanded:change(p.expanded,yes)}))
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
    return <Button size="sm" icon={icon} variant={active?'outline':'ghost'}
      tone={key==='failed'?'danger':active?'accent':key==='waiting'?'warning':'neutral'}
      tooltip={key==='done'?'Turnos finalizados. O projeto pode continuar em andamento.':title}
      onPress={()=>{
        if(key==='favorites') set(starred,!favorites)
        else set(status,active?'all':key)
        resetView()
      }}>{title} · {count}</Button>
  }
  return <Box height="100%" gap="sm">
    <Input type="search" label="Buscar projetos e conversas" labelHidden placeholder="Projetos, workspaces e conversas"
      value={query} onChange={value=>{set(search,value); resetView()}} />
    <Grid columns={2} gap="xs">
      {filterButton('waiting','Precisa de você',counts.waiting,'bell')}
      {filterButton('working','Trabalhando',counts.working,'activity')}
      {filterButton('done','Finalizados',counts.done,'check')}
      {filterButton('favorites','Favoritos',counts.favorites,'star')}
    </Grid>
    {counts.failed>0 || filter==='failed' ? filterButton('failed','Problemas',counts.failed,'error'):null}
    <Row gap="xs" wrap>
      <Button size="sm" variant="ghost" tone={!isActivity?'accent':'neutral'} icon="layers"
        onPress={()=>{set(mode,'tree');resetView()}}>Projetos · {projects.length}</Button>
      <Button size="sm" variant="ghost" tone={isActivity?'accent':'neutral'} icon="activity"
        onPress={()=>{set(mode,'activity');resetView()}}>Atividade</Button>
      {!isActivity && !auto ? <IconButton label="Recolher tudo" icon="collapse" variant="ghost" size="sm"
        onPress={()=>{update(prefs,p=>({...p,expanded:[]}));update(treeVersion,n=>n+1);resetView()}}/>:null}
      <IconButton label="Atualizar" icon="refresh" disabled={read(busy)} variant="ghost" size="sm"
        onPress={()=>{set(notice,'');return reload()}}/>
    </Row>
    {auto || favorites ? <Button variant="ghost" size="xs" icon="close" onPress={()=>{
      set(search,'');set(status,'all');set(starred,false);resetView()
    }}>Limpar filtros</Button>:null}
    <Separator/>
    {snapshot?.warnings.map(w=><Text tone="warning" size="xs">{w}</Text>)}
    {read(notice)?<Text size="sm" tone="accent">{read(notice)}</Text>:null}
    {read(busy)&&!snapshot?<Spinner label="Carregando projetos"/>:null}
    <Box scroll="y" grow minHeight={0} gap="xs">
      {items.length ? <Tree key={isActivity?'activity':auto?'filtered:'+query+filter:'tree:'+read(treeVersion)} label="Explorador" items={items} expanded={expanded} maxHeight="none"
        selected={owner?current:undefined} onToggle={toggleNode} onSelect={choose} onAction={activate}/>:
        snapshot?<EmptyState title={snapshot.projects.length?'Nenhum resultado':'Nenhum projeto disponível'} icon="folder"/>:null}
      {more?<Button variant="ghost" onPress={()=>update(limit,n=>n+100)}>Mostrar mais</Button>:null}
    </Box>
    {owner?<Box gap="xs">
      <Separator/>
      {picked?<Text size="sm">{short(picked.title,300)}</Text>:null}
      <Row gap="xs">
        <IconButton icon="star" label={owner.favorite?'Remover favorito':'Favoritar projeto'}
          tone={owner.favorite?'warning':'neutral'} variant="ghost"
          onPress={()=>update(prefs,p=>({...p,favorites:toggle(p.favorites,owner.id)}))}/>
        <Text truncate>{short(owner.name,160)}</Text>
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
}
