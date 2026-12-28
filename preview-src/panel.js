// All projects, conversations and states are fictional.
const samples = {
  'game-lanterna': [['Ajuste das lanternas','waiting',2],['Iluminação do cais','working',6],['Limites da ponte','done',24]],
  'brisa-game': [['Revisão do mapa','waiting',14,'Roteiro'],['Revisão do mapa','done',46,'Cenário'],['Arquivo','empty',0,'Arquivo']],
  'game-ponte-azul': [['Reflexos do cenário','working',11]],
  'game-orbita': [['Movimento da câmera','done',35]],
  'app-caderno': [['Conferir o novo relatório','waiting',7],['Agenda semanal','working',19]],
  'site-vento': [['Escolha da capa','waiting',28],['Navegação no celular','done',45]],
  'cli-colmeia': [['Busca de conversas','working',4]],
  'app-farol': [['Filtro de treinos','done',53]],
  'bot-correio': [['Revisar links duplicados','waiting',37]],
  'tool-inicio': [['Validar a estrutura inicial de um projeto com várias frentes simultâneas','done',55]]
}
const data = names.map(name => ({
  id:name, name, category:category(name), partial:false,
  rows:(samples[name] || []).map(([title,state,min,workspaceName],i) => ({
    title, state, id:name+'-'+i, at:-min, workspace:workspaceName?name+'-'+workspaceName:name, workspaceName, terminal:i===1?'demo':undefined, environment:'Local'
  }))
}))
const icons = {
  tree:'M4 3h6v5H4zM14 10h6v5h-6zM14 18h6v4h-6zM7 8v12h7M7 12.5h7',
  working:'M2 12h5l3-8 4 16 3-8h5',
  waiting:'M5 16h14l-2-3V9a5 5 0 0 0-10 0v4zM10 20q2 2 4 0',
  done:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6',
  favorites:'M12 2l3 6.6 7 .9-5.2 5 1.3 7-6.1-3.4-6.1 3.4 1.3-7-5.2-5 7-.9Z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  next:'M9 5l7 7-7 7',
  plus:'M5 12h14M12 5v14', minus:'M5 12h14', close:'M6 6l12 12M6 18 18 6',
  workspace:'M6 3v12m0-2q12 0 12-4M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  front:'M4 8h16v12H4zM12 8V4h-2M8 13v2m8-2v2M2 13v3m20-3v3',
  more:'M4 12h.8m6.8 0h.8m6.8 0h.8', folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z',
  open:'M3 18V6q0-2 2-2h4l3 3h7q2 0 2 2M3 19l3-8h16l-3 8z',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.2',
  reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  Games:'M8 6h8q4 0 5 8l.5 3q0 4-4 1l-3-3h-5l-3 3q-4 3-4-1l.5-3q1-8 5-8M6 11h4m-2-2v4m7-1h.2m2-2h.2',
  Sistemas:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  Sites:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20',
  Ferramentas:'M21 4l-5 5-3-3 4-4a6 6 0 0 0-8 8L3 16a3 3 0 0 0 4 4l6-6a6 6 0 0 0 8-10Z',
  Automações:'M14 2L4 14h7l-1 8 10-13h-7z',
  'A classificar':'M3 14l3-10h12l3 10v6H3zM3 14h5l2 3h4l2-3h5',
  empty:'M3 12h18', failed:'M12 3l10 17H2zM12 9v4m0 3v.2'
}
const $ = id => document.getElementById(id)
const el = (tag, cls, text) => {
  const element = document.createElement(tag)
  if (cls) element.className = cls
  if (text !== undefined) element.textContent = text
  return element
}
function icon(name, cls='') {
  const node = document.createElementNS('http://www.w3.org/2000/svg','svg')
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width': name==='more'?3:1.75,'stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':true,class:cls})) node.setAttribute(key,value)
  const path = document.createElementNS(node.namespaceURI,'path')
  path.setAttribute('d', icons[name])
  node.append(path)
  return node
}
const defaults = () => ({ favorites:['game-lanterna','site-vento'], categories:{}, expanded:['Games','game-lanterna'], theme:'dark' })
const storageKey='project-explorer.preview.v1'
let prefs = defaults()
try {prefs = {...prefs, ...JSON.parse(localStorage.getItem(storageKey))}} catch {}
const overrides=new Map()
let mode='tree', filter='all', stars=false, selected='', editProject
const q=$('q'), results=$('results')
function message(text='') {
  $('notice').hidden=!text
  $('notice').textContent=text
}
function save() {
  try {localStorage.setItem(storageKey,JSON.stringify(prefs))}
  catch {message('Armazenamento indisponível. Suas alterações duram até fechar a prévia.')}
}
function button(label, cls, action, ...children) {
  const node=el('button',cls)
  node.title=label
  node.setAttribute('aria-label',label)
  node.append(...children)
  node.onclick=()=>{
    message()
    action()
    if(!node.isConnected) Array.from(document.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===label)?.focus({preventScroll:true})
  }
  return node
}
function changeView() {
  selected=''; overrides.clear(); results.scrollTop=0
  message(); render()
}
function edit(project) {
  editProject=project
  $('favorite').checked=project.favorite
  $('project').textContent=project.name
  $('category').value=prefs.categories[project.id]||''
  document.querySelector('dialog').showModal()
}
const quantity=(n,singular,plural)=>n+' '+(n===1?singular:plural)
const frontCount=rows=>rows.filter(r=>r.state!=='empty' && r.state!=='unknown').length
const waitingCount=rows=>rows.filter(r=>r.state==='waiting').length

function mark(name) {
  const img=el('img')
  img.alt=''
  img.src=marks[name+'-'+prefs.theme]
  return img
}

function stateText(row) {
  const label=el('span','state '+row.state,labels[row.state])
  if(row.state==='working') label.prepend(mark('pulse'))
  return label
}

function session(project,row,list=false) {
  const line=el('div','line'+(list?' entry':'')+(selected===row.id?' chosen':''))
  const context=[project.name,row.workspaceName,row.environment].filter(Boolean).join(' / ')
  const name=[row.title,context,labels[row.state]].join(' · ')
  const title=el('span','cut',row.title)
  if(list) title.append(el('small','',context))
  const b=button(name,'session '+row.state+'-icon',()=>{
    selected=row.id
    render()
    message(row.title+' · Prévia. '+(row.terminal?'O plugin tentará focar o terminal existente.':'O plugin abrirá o workspace. Escolha o chat no Orca.'))
  },icon(row.state==='working'?'front':row.state),title)
  b.dataset.session=row.id
  if(list) b.append(stateText(row))
  line.append(b)
  if(!list) line.append(button('Detalhes · '+name,'rail details',()=>{
    selected=row.id
    render()
    message([row.title,context,labels[row.state]].join(' · '))
  },stateText(row)))
  return line
}

function summary(count,waiting,open) {
  const rail=el('span','rail')
  rail.append(waiting && !open ? el('span','pending',waiting+' à espera') : el('span','total',count))
  return rail
}

function renderTree(projects,auto,filtered) {
  // Filtered changes live only until the next search, filter or view change.
  const expanded=id=>overrides.get(id) ?? (auto || prefs.expanded.includes(id))
  function change(ids,open) {
    if(filtered) {
      for(const id of ids) overrides.set(id,open)
    } else {
      const saved=new Set(prefs.expanded)
      for(const id of ids) open?saved.add(id):saved.delete(id)
      prefs.expanded=[...saved]
      save()
    }
    render()
  }
  function all(open) {
    const ids=new Set()
    for(const p of projects){
      ids.add(p.category)
      if(p.rows.length) ids.add(p.id)
      if(p.workspaceCount>1) for(const group of p.groups) ids.add('w:'+group.id)
    }
    change(ids,open)
  }
  function branch(id,label,cls,glyph,text) {
    const b=button(label,cls,()=>change([id],!expanded(id)),icon('next','chev'),glyph,el('span','cut',text))
    b.setAttribute('aria-expanded',expanded(id))
    return b
  }
  $('modes').append(
    button('Expandir todos','icon expand',()=>all(true),icon('plus')),
    button('Retrair todos','icon',()=>all(false),icon('minus'))
  )
  for(const cat of categories){
    const group=projects.filter(p=>p.category===cat)
    if(!group.length) continue
    const waiting=group.reduce((sum,p)=>sum+waitingCount(p.rows),0)
    const head=branch(cat,cat,'group',icon(cat),cat+(waiting&&!expanded(cat)?' · '+group.length:''))
    head.append(summary(quantity(group.length,'projeto','projetos'),waiting,expanded(cat)))
    results.append(head)
    if(!expanded(cat)) continue
    const projectsNode=el('div','branch')
    results.append(projectsNode)
    for(const p of group){
      const line=el('div','line project')
      const glyph=p.favorite?mark('star'):icon(expanded(p.id)?'open':'folder')
      const name=p.rows.length?branch(p.id,p.name,'name',glyph,p.name):
        button(p.name,'name',()=>edit(p),el('span','chev'),glyph,el('span','cut',p.name))
      const showing=frontCount(p.rows)
      const count=auto && showing && showing!==p.total?showing+' de '+p.total:
        p.workspaceCount>1?quantity(p.workspaceCount,'workspace','workspaces'):
        p.total?quantity(p.total,'frente','frentes'):'Sem sessão'
      const rail=summary(count,waitingCount(p.rows),expanded(p.id))
      rail.append(button('Detalhes de '+p.name,'icon',()=>edit(p),icon('more')))
      line.append(name,rail)
      projectsNode.append(line)
      if(!p.rows.length || !expanded(p.id)) continue
      const sessions=el('div','branch')
      projectsNode.append(sessions)
      for(const workspace of p.groups) {
        let parent=sessions
        if(p.workspaceCount>1){
          const id='w:'+workspace.id
          const heading=branch(id,'Workspace · '+workspace.name,'workspace',icon('workspace'),workspace.name)
          const size=frontCount(workspace.rows)
          heading.append(summary(size?quantity(size,'frente','frentes'):'Sem sessão',waitingCount(workspace.rows),expanded(id)))
          sessions.append(heading)
          if(!expanded(id)) continue
          parent=el('div','branch')
          sessions.append(parent)
        }
        for(const row of workspace.rows) {
          if(row.state==='empty') parent.append(button('Abrir workspace · '+workspace.name,'session empty',()=>message('Prévia. O plugin abrirá o workspace.'),icon('folder'),el('span','cut','Abrir workspace'),summary('Sem sessão')))
          else parent.append(session(p,row))
        }
      }
    }
  }
}

function clearFilters() {
  q.value=''
  filter='all'
  stars=false
  changeView()
  q.focus()
}

function render() {
  const auto=!!q.value.trim() || filter!=='all'
  const filtered=auto || stars
  const {projects,counts}=projectView(data,prefs,q.value,filter,stars)
  const filters=$('filters'), modes=$('modes'), totals=$('totals')
  const scroll=results.scrollTop
  results.replaceChildren()
  filters.replaceChildren()
  modes.replaceChildren()
  document.documentElement.dataset.theme=prefs.theme
  $('theme').replaceChildren(icon(prefs.theme==='dark'?'sun':'moon'))
  $('theme').title=prefs.theme==='dark'?'Usar tema claro':'Usar tema escuro'
  $('theme').setAttribute('aria-label',$('theme').title)
  for (const [key,label] of Object.entries({waiting:'Precisa de você',working:'Trabalhando',done:'Finalizados',favorites:'Favoritos'})) {
    const active=key==='favorites'?stars:filter===key
    const glyph=active?mark('active'):key==='working'?mark('pulse'):key==='favorites'?mark('star'):icon(key)
    const b=button(label,key+'-icon',()=>{
      if(key==='favorites') stars=!stars
      else filter=active?'all':key
      changeView()
    },glyph,label,el('b','',counts[key]))
    b.setAttribute('aria-pressed',active)
    if(key==='done') b.title='Turnos finalizados, independentemente do andamento do projeto'
    filters.append(b)
  }
  for(const [key,label] of [['tree','Projetos'],['activity','Atividade']]){
    const b=button(label,'',()=>{mode=key;changeView()},icon(key==='tree'?'tree':'working'),label)
    b.setAttribute('aria-pressed',key===mode)
    modes.append(b)
  }
  const count=projects.reduce((sum,p)=>sum+frontCount(p.rows),0)
  totals.replaceChildren(quantity(projects.length,'projeto','projetos')+' · '+quantity(count,'frente','frentes'))
  if(filtered) totals.append(button('Limpar filtros','',clearFilters,icon('close'),'Limpar filtros'))
  if(mode==='tree') renderTree(projects,auto,filtered)
  else {
    for(const {project,row} of activity(projects)) {
      if(row.state==='empty') results.append(button(row.workspaceName,'session empty',()=>message('Prévia. O plugin abrirá o workspace.'),icon('folder'),el('span','cut',row.workspaceName+' / '+project.name),stateText(row)))
      else results.append(session(project,row,true))
    }
    for(const project of projects.filter(p=>!p.rows.length)){
      results.append(button(project.name,'session empty',()=>edit(project),icon('folder'),el('span','cut',project.name),'Sem sessão'))
    }
  }
  modes.append(button('Atualizar','icon refresh',()=>{
    render()
    message('Prévia atualizada com os mesmos exemplos fictícios.')
  },icon('reset')))
  if(!projects.length) results.append(el('div','blank','Nenhum resultado para esta combinação.'))
  results.scrollTop=scroll
}
$('logo').append(icon('tree')); $('glass').append(icon('search')); $('info').append(icon('info')); $('reset').append(icon('reset'))
$('theme').onclick=()=>{prefs.theme=prefs.theme==='dark'?'light':'dark';save();render()}
$('reset').onclick=()=>{prefs=defaults();save();mode='tree';stars=false;filter='all';q.value='';changeView()}
$('category').append(new Option('Automática',''),...categories.map(c=>new Option(c,c)))
$('cancel').onclick=()=>document.querySelector('dialog').close()
$('save').onclick=()=>{
  const value=$('category').value
  if($('favorite').checked!==editProject.favorite) prefs.favorites=toggle(prefs.favorites,editProject.id)
  if(value) prefs.categories[editProject.id]=value
  else delete prefs.categories[editProject.id]
  document.querySelector('dialog').close()
  const target=value||category(editProject.name)
  if(target!==editProject.category && !prefs.expanded.includes(target)) prefs.expanded.push(target)
  save();changeView()
  const details=[...results.querySelectorAll('.project .icon')].find(b=>b.title==='Detalhes de '+editProject.name)
  if(details) details.focus()
  else q.focus()
  message(editProject.name+' · '+target)
}
q.oninput=changeView
document.addEventListener('keydown',event=>{
  if(document.querySelector('dialog').open) return
  if(event.key==='/' && document.activeElement!==q){event.preventDefault();q.focus()}
  if(event.key==='Escape'){q.value='';changeView();q.focus()}
  const current=document.activeElement
  if(!results.contains(current) || !['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return
  event.preventDefault()
  const list=[...results.querySelectorAll('button:not(.icon,.details)')]
  const item=current.closest('.line')?.querySelector('button') ?? current
  const i=list.indexOf(item)
  if(event.key==='ArrowUp') list[i-1]?.focus()
  if(event.key==='ArrowDown') list[i+1]?.focus()
  if(event.key==='Home') list[0]?.focus()
  if(event.key==='End') list.at(-1)?.focus()
  const state=item.getAttribute('aria-expanded')
  if(event.key==='ArrowRight'){
    if(state==='false') item.click()
    else if(state==='true') list[i+1]?.focus()
  }
  if(event.key==='ArrowLeft'){
    if(state==='true') item.click()
    else {
      const parent=item.closest('.branch')?.previousElementSibling
      if(parent) (parent.matches('button')?parent:parent.querySelector('button'))?.focus()
    }
  }
})
render()
