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
  next:'M9 5l7 7-7 7', collapse:'M6 8l6-5 6 5M6 16l6 5 6-5',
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
let mode='tree', filter='all', stars=false, folded=[], selected='', editProject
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
  selected=''; folded=[]; results.scrollTop=0
  message(); render()
}
function edit(project) {
  editProject=project
  $('project').textContent=project.name
  $('category').value=prefs.categories[project.id]||''
  document.querySelector('dialog').showModal()
}
function pending(n) {
  const tag=el('span','pending')
  tag.append(icon('waiting'),String(n))
  tag.title=n+' aguardando resposta'
  return tag
}
function session(project,row,list=false) {
  const status=row.failed?'failed':row.state
  const title=el('span','cut',row.title)
  if(list) title.append(el('small','',[project.name,row.workspaceName,row.environment].filter(Boolean).join(' · ')))
  const b=button([row.title,project.name,row.workspaceName,labels[row.state]].filter(Boolean).join(' · '), 'session '+status+'-icon'+(selected===row.id?' chosen':''), ()=>{
    selected=row.id; render()
    message(row.title+' · Prévia. '+(row.terminal?'O plugin tentará focar o terminal existente.':'O plugin abrirá o workspace. Escolha o chat no Orca.'))
  },icon(status),title,list?el('time','',-row.at+' min'):el('span','state '+status,({waiting:'Aguardando',working:'Trabalhando',done:'Turno finalizado'})[row.state]))
  b.dataset.session=row.id
  return b
}
function render() {
  const auto=!!q.value.trim() || filter!=='all'
  const expanded=id=>auto?!folded.includes(id):prefs.expanded.includes(id)
  const flip=id=>{
    if(auto) folded=toggle(folded,id)
    else {prefs.expanded=toggle(prefs.expanded,id); save()}
    render()
  }
  const {projects,counts}=projectView(data,prefs,q.value,filter,stars)
  const filters=$('filters'), modes=$('modes')
  results.replaceChildren(); filters.replaceChildren(); modes.replaceChildren()
  document.documentElement.dataset.theme=prefs.theme
  $('theme').replaceChildren(icon(prefs.theme==='dark'?'sun':'moon'))
  $('theme').title=prefs.theme==='dark'?'Usar tema claro':'Usar tema escuro'
  $('theme').setAttribute('aria-label',$('theme').title)
  for (const [key,label] of Object.entries({waiting:'Precisa de você',working:'Trabalhando',done:'Finalizados',favorites:'Favoritos'})) {
    const b=button(label,key+'-icon',()=>{
      if(key==='favorites') stars=!stars
      else filter=filter===key?'all':key
      changeView()
    },icon(key),label,el('b','',counts[key]))
    b.setAttribute('aria-pressed',key==='favorites'?stars:filter===key)
    if(key==='done') b.title='Turnos finalizados, independentemente do andamento do projeto'
    filters.append(b)
  }
  for(const [key,label] of [['tree','Projetos'],['activity','Atividade']]){
    const b=button(label,'',()=>{mode=key;changeView()},icon(key==='tree'?'tree':'working'),label)
    if(key==='tree') b.append(el('small','',projects.length))
    b.setAttribute('aria-pressed',key===mode)
    modes.append(b)
  }
  if(mode==='tree'){
    modes.append(button('Recolher tudo','icon',()=>{
      if(auto) folded=[...categories,...projects.map(p=>p.id)]
      else {prefs.expanded=[]; save()}
      render()
    },icon('collapse')))
    for(const cat of categories){
      const group=projects.filter(p=>p.category===cat)
      if(!group.length) continue
      const n=group.reduce((sum,p)=>sum+p.pending,0)
      const head=button(cat+(n?' · '+n+' aguardando':''),'group',()=>flip(cat),icon('next','chev'),icon(cat),cat,el('span','total',group.length))
      head.setAttribute('aria-expanded',expanded(cat))
      if(n) head.append(pending(n))
      results.append(head)
      if(!expanded(cat)) continue
      const branch=el('div','branch')
      results.append(branch)
      for(const p of group){
        const line=el('div','project')
        const name=button(p.name+(p.pending?' · '+p.pending+' aguardando':''),'name',()=>flip(p.id),icon('next','chev'),icon(expanded(p.id)?'open':'folder'),el('span','cut',p.name))
        name.setAttribute('aria-expanded',expanded(p.id))
        if(expanded(p.id) && p.rows[0]?.environment) name.append(el('span','tag',p.rows[0].environment))
        if(p.pending) name.append(pending(p.pending))
        else name.append(el('span','total',p.total||'Sem sessão'))
        const star=button('Favorito · '+p.name,'icon star',()=>{prefs.favorites=toggle(prefs.favorites,p.id);save();render()},icon('favorites'))
        star.setAttribute('aria-pressed',p.favorite)
        line.append(name,star,button('Categoria · '+p.name,'icon',()=>edit(p),icon('more')))
        branch.append(line)
        if(!expanded(p.id)) continue
        const sessions=el('div','branch')
        if(!p.rows.length) sessions.append(el('div','session empty','Sem sessão disponível'))
        for(const group of p.groups) {
          let parent=sessions
          const id='w:'+group.id
          if(p.workspaceCount>1){
            const heading=button('Workspace · '+group.name,'workspace',()=>flip(id),icon('next','chev'),icon('tree'),el('span','cut',group.name))
            heading.setAttribute('aria-expanded',expanded(id))
            if(group.pending) heading.append(pending(group.pending))
            else if(group.rows.every(r=>r.state==='empty')) heading.append(el('span','total','Sem sessão'))
            sessions.append(heading)
            if(!expanded(id)) continue
            parent=el('div','branch children')
            sessions.append(parent)
          }
          for(const row of group.rows) {
            if(row.state==='empty') parent.append(button('Abrir workspace · '+group.name,'session empty',()=>message('Prévia. O plugin abrirá o workspace.'),icon('folder'),'Abrir workspace'))
            else parent.append(session(p,row))
          }
        }
        branch.append(sessions)
      }
    }
  } else {
    const items=activity(projects)
    for(const key of ['waiting','working','done','empty']){
      const group=items.filter(i=>i.row.state===key)
      if(key==='empty') group.push(...projects.filter(p=>p.rows.length===0).map(project=>({project})))
      if(!group.length) continue
      const heading=el('div','bucket '+key)
      heading.append(icon(key),labels[key]+' · '+group.length)
      results.append(heading)
      for(const {project,row} of group){
        const item=el('div','entry')
        item.append(row && row.state!=='empty'?session(project,row,true):button(project.name,'session empty',()=>{mode='tree';q.value=project.name;changeView()},icon('folder'),[project.name,row?.workspaceName].filter(Boolean).join(' · ')))
        results.append(item)
      }
    }
  }
  if(!projects.length){
    const blank=el('div','blank',data.length?'Nenhum resultado para esta combinação.':'Nenhum projeto disponível.')
    blank.append(button('Limpar busca e filtros','',()=>{q.value='';filter='all'; stars=false;changeView();q.focus()},'Limpar busca e filtros'))
    results.append(blank)
  }
}
$('logo').append(icon('tree')); $('glass').append(icon('search')); $('info').append(icon('info')); $('reset').append(icon('reset'))
$('theme').onclick=()=>{prefs.theme=prefs.theme==='dark'?'light':'dark';save();render()}
$('reset').onclick=()=>{prefs=defaults();save();mode='tree';stars=false;filter='all';q.value='';changeView()}
$('category').append(new Option('Automática',''),...categories.map(c=>new Option(c,c)))
$('cancel').onclick=()=>document.querySelector('dialog').close()
$('save').onclick=()=>{
  const value=$('category').value
  if(value) prefs.categories[editProject.id]=value
  else delete prefs.categories[editProject.id]
  document.querySelector('dialog').close()
  save();changeView()
  message(editProject.name+' · '+(value||category(editProject.name)))
}
q.oninput=changeView
document.addEventListener('keydown',event=>{
  if(document.querySelector('dialog').open) return
  if(event.key==='/' && document.activeElement!==q){event.preventDefault();q.focus()}
  if(event.key==='Escape'){q.value='';changeView();q.focus()}
  if(results.contains(document.activeElement)&&['ArrowDown','ArrowUp'].includes(event.key)){
    event.preventDefault()
    const list=[...results.querySelectorAll('button:not(.icon)')]
    list[list.indexOf(document.activeElement)+(event.key==='ArrowUp'?-1:1)]?.focus()
  }
})
render()
