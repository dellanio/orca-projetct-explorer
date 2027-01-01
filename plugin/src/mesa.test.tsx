import { assert, mockHost, mount, mountWorker, test } from 'orca/testing'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as panel from './panel'
import * as main from './worker'
import { ageText, clampLines, countTasks, isStale, needsMe, needsFetch, parseMesa, tabTasks, type MesaReply, type MesaSync } from './mesa'

const now = new Date().toISOString()
// Fictional queue data only.
const raw = {schema_version:'1.0', queue_sha:'a'.repeat(40), generated_at:now, skipped:0, projects:[
  {id:'farol', repo:'demo/farol', tasks:[
    {id:'001', title:'Publicar demonstração', status:'done', environment:'Nuvem', pr:'https://github.com/demo/farol/pull/7'},
    {id:'002', title:'Escolher cor', status:'waiting', waitReason:'needs_input', assignee:'lider-demo',
      environment:'Local', machine:'maquina-demo', blockers:['Falta a cor'], questions:['Azul ou verde?']},
    {id:'003', title:'Pausada', status:'waiting', waitReason:'paused', blockers:['Sem cota']},
    {id:'004', title:'Ideia futura', status:'pending'}
  ]},
  {id:'ponte', repo:'demo/ponte', tasks:[]}
]}
const section={label:'Mesa de Trabalho'}
const local={label:'Workspaces Locais'}
const search={label:'Buscar projetos e conversas'}
const farol={label:'farol'}
const refresh={label:'Buscar a fila agora'}
const pill=(key:string)=>({testId:'mesa-filter:'+key})

async function open(reply:() => MesaReply, persisted?:Record<string,unknown>,
  sync:() => MesaSync | Promise<MesaSync>=() => ({sync:'ok',reply:reply()})) {
  let calls=0, syncs=0
  const host=mockHost({capabilities:['workspace:read','agent:read'],requests:{
    catalog:()=>({projects:[],warnings:[]}),
    mesa:()=>{calls++; return reply()},
    mesaSync:()=>{syncs++; return sync()}
  }})
  const view=await mount(panel,{host, ...(persisted?{persisted:{plugin:persisted}}:{})})
  return {view, text:()=>JSON.stringify(view.tree()), calls:()=>calls, syncs:()=>syncs}
}
const ok=():MesaReply=>({status:'ok', mesa:parseMesa(raw)!})

test('projeção recusa formato desconhecido e descarta campo ou link inválido',()=>{
  assert.equal(parseMesa({...raw,schema_version:'2.0'}),null)
  assert.equal(parseMesa({...raw,queue_sha:'curto'}),null)
  assert.equal(parseMesa(null),null)
  const mesa=parseMesa({...raw,projects:[{id:'x',repo:'demo/x',segredo:'não',tasks:[
    {id:'1',title:'A',status:'done',pr:'javascript:alert(1)',transcript:'não'},
    {id:'2',title:'B',status:'inventado'}
  ]}]})!
  assert.deepEqual(mesa.projects[0],{id:'x',repo:'demo/x',omitted:0,tasks:[{id:'1',title:'A',status:'done',blockers:[],questions:[]}]})
})

test('precisa de mim exige espera, needs_input e pergunta; bloqueio sozinho não basta',()=>{
  const tasks=parseMesa(raw)!.projects[0].tasks
  assert.deepEqual(tasks.filter(needsMe).map(t=>t.id),['002'])
  assert.equal(needsMe({...tasks[1],questions:[]}),false)
  assert.equal(needsMe({...tasks[1],status:'done'}),false)
  assert.ok(!isStale(now,Date.parse(now)+59*60000))
  assert.ok(isStale(now,Date.parse(now)+61*60000))
})

test('seção começa minimizada, com o resumo da fila no cabeçalho',async()=>{
  const {view,text,calls}=await open(ok)
  assert.equal(calls(),1)
  assert.match(text(),/1 precisa de mim/)
  assert.ok(!text().includes('farol'))
  await view.toggle(section)
  assert.equal(calls(),2)
  assert.ok(!text().includes('"1 precisa de mim"'))
  assert.match(text(),/farol/)
  assert.match(text(),/aaaaaaa/)
  assert.ok(!text().includes('Escolher cor'))
  assert.equal(view.persisted.plugin.mesaOpen,true)
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
  assert.deepEqual(view.refusals,[])
})

test('projeto expandido separa Acompanhamento e Backlog e omite campos ausentes',async()=>{
  const {view,text}=await open(ok,{mesaOpen:true})
  await view.toggle(farol)
  for(const part of ['#001','Publicar demonstração','#002','Escolher cor','Aguarda sua resposta','lider-demo','Local · maquina-demo',
    'Falta a cor','Azul ou verde?','Em espera · pausada','Nuvem','Concluída','1 bloqueio','1 pergunta para você',
    'https://github.com/demo/farol/pull/7']) assert.ok(text().includes(part),part)
  assert.ok(!/não informado|Bloqueio:|Pergunta:/.test(text()))
  assert.ok(!text().includes('Ideia futura'))
  await view.select({type:'Tabs'},'backlog')
  assert.match(text(),/Ideia futura/)
  assert.ok(!text().includes('Escolher cor'))
  await view.toggle(farol)
  assert.ok(!text().includes('Ideia futura'))
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
})

test('filtros por status contam, escolhem projetos e não mexem na expansão normal',async()=>{
  const {view,text}=await open(ok,{mesaOpen:true})
  const mesa=parseMesa(raw)!
  assert.deepEqual((['mine','running','blocked','done','failed'] as const).map(f=>countTasks(mesa.projects,f)),[1,0,2,1,0])
  assert.deepEqual(tabTasks(mesa.projects[0],'follow',['blocked']).map(t=>t.id),['002','003'])
  assert.equal(view.find(pill('failed')),null)
  await view.press(pill('mine'))
  assert.equal(view.find({label:'ponte'}),null)
  assert.match(text(),/Escolher cor/)
  assert.ok(!text().includes('Publicar demonstração'))
  assert.ok(!text().includes('Pausada'))
  await view.select({type:'Tabs'},'backlog')
  assert.match(text(),/Nenhuma tarefa nesta aba com este filtro/)
  await view.press(pill('mine'))
  await view.press(pill('done'))
  assert.match(text(),/Publicar demonstração/)
  assert.ok(!text().includes('Escolher cor'))
  await view.press(pill('done'))
  await view.press(pill('running'))
  assert.match(text(),/Nenhuma tarefa com este filtro/)
  await view.press(pill('all'))
  assert.ok(view.find({label:'ponte'}))
  assert.ok(!text().includes('Publicar demonstração'))
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
})

test('filtros somam estados e a combobox limita a Mesa a um projeto',async()=>{
  const mesa=parseMesa({...raw,projects:[...raw.projects,
    {id:'cais',repo:'demo/cais',tasks:[{id:'1',title:'Rodando',status:'in-progress'}]}]})!
  let current=mesa
  const combo={label:'Projeto da Mesa'}
  const {view,text}=await open(()=>({status:'ok',mesa:current}),{mesaOpen:true})
  await view.press(pill('running'))
  await view.press(pill('done'))
  assert.match(text(),/Rodando/)
  assert.match(text(),/Publicar demonstração/)
  assert.ok(!text().includes('Escolher cor'))
  await view.select(combo,'farol')
  assert.equal(view.find({label:'cais'}),null)
  assert.match(text(),/Publicar demonstração/)
  await view.press(pill('done'))
  assert.match(text(),/Nenhuma tarefa deste projeto com este filtro/)
  await view.press(pill('all'))
  assert.match(text(),/Escolher cor/)
  assert.equal(view.find({label:'ponte'}),null)
  // A picked project that leaves the queue gives the whole board back.
  current={...mesa,projects:mesa.projects.slice(1)}
  await view.press(refresh)
  assert.ok(view.find({label:'ponte'}) && view.find({label:'cais'}))
  current=mesa
  await view.press(refresh)
  await view.select(combo,'*')
  assert.ok(view.find({label:'ponte'}))
  assert.ok(!text().includes('Escolher cor'))
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
})

test('falhas ganham filtro só quando existem',async()=>{
  const mesa=parseMesa({...raw,projects:[{id:'farol',repo:'demo/farol',tasks:[{id:'1',title:'Quebrou',status:'failed'}]}]})!
  const {view,text}=await open(()=>({status:'ok',mesa}),{mesaOpen:true})
  await view.press(pill('failed'))
  assert.match(text(),/Quebrou/)
})

test('maximizar uma seção minimiza a outra e restaurar reabre as duas',async()=>{
  const {view,text}=await open(ok,{mesaOpen:true})
  const shown=()=>[view.persisted.plugin.localOpen ?? true,view.persisted.plugin.mesaOpen]
  await view.press({testId:'focus:mesa'})
  assert.deepEqual(shown(),[false,true])
  assert.ok(!text().includes('Expandir todos'))
  assert.match(text(),/0 trabalhando · 0 projetos/)
  assert.match(text(),/Restaurar as duas seções/)
  await view.press({testId:'focus:mesa'})
  assert.deepEqual(shown(),[true,true])
  await view.press({testId:'focus:local'})
  assert.deepEqual(shown(),[true,false])
  assert.match(text(),/1 precisa de mim/)
  await view.press({testId:'focus:mesa'})
  assert.deepEqual(shown(),[false,true])
  await view.type(search,'x')
  assert.deepEqual(shown(),[true,true])
  await view.toggle(local)
  await view.toggle(section)
  assert.deepEqual(shown(),[false,false])
  await view.press({testId:'focus:local'})
  assert.deepEqual(shown(),[true,false])
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
})

test('bloqueios viram lista única e texto longo abre e fecha',async()=>{
  const long='Primeiro motivo '+'muito detalhado '.repeat(15)+'fim'
  assert.deepEqual(clampLines(['a','b']),{shown:['a','b'],clipped:false})
  assert.equal(clampLines([long]).clipped,true)
  assert.ok(clampLines([long]).shown[0].length<=132)
  assert.equal(clampLines(['a','b','c','d']).shown.length,3)
  const mesa=parseMesa({...raw,projects:[{id:'farol',repo:'demo/farol',tasks:[
    {id:'1',title:'Travada',status:'waiting',waitReason:'paused',assignee:'Não informado',executor:'null',blockers:[long,'Segundo motivo']}]}]})!
  const {view,text}=await open(()=>({status:'ok',mesa}),{mesaOpen:true})
  await view.toggle(farol)
  assert.match(text(),/2 bloqueios/)
  assert.ok(!/Não informado|"null"/.test(text()))
  assert.ok(!text().includes('Segundo motivo'))
  await view.press({text:'Ver mais'})
  assert.ok(text().includes(long) && text().includes('Segundo motivo'))
  await view.press({text:'Ver menos'})
  assert.ok(!text().includes('Segundo motivo'))
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
})

test('carregando, vazio, ausente, erro e desatualizado',async()=>{
  const missing=await open(()=>({status:'missing'}),{mesaOpen:true})
  assert.match(missing.text(),/Projeção local ausente/)
  const invalid=await open(()=>({status:'invalid'}),{mesaOpen:true})
  assert.match(invalid.text(),/Não foi possível ler a Mesa/)
  const empty=await open(()=>({status:'ok',mesa:{...parseMesa(raw)!,projects:[]}}),{mesaOpen:true})
  assert.match(empty.text(),/Nenhum projeto na Mesa/)
  const old=await open(()=>({status:'ok',mesa:{...parseMesa(raw)!,generated_at:'2026-01-01T00:00:00Z'}}),{mesaOpen:true})
  assert.match(old.text(),/Desatualizado/)
  assert.match(old.text(),/Fila há \d+d/)
  assert.equal(ageText(now,Date.parse(now)+90*60000),'há 1h')
  const later=await open(ok,{mesaOpen:true},()=>({sync:'failed',reply:ok()}))
  await later.view.press(refresh)
  assert.match(later.text(),/Busca falhou/)
  assert.match(later.text(),/farol/)
  assert.deepEqual(later.view.errors,[])
})

test('o botão busca a fila e a abertura só busca quando a leitura envelheceu',async()=>{
  const fresh=parseMesa({...raw,queue_sha:'b'.repeat(40),projects:[{id:'novo',repo:'demo/novo',tasks:[]}]})!
  const synced=():MesaSync=>({sync:'ok',reply:{status:'ok',mesa:fresh}})
  const recent=await open(ok,{mesaOpen:true},synced)
  assert.equal(recent.syncs(),0)
  await recent.view.press(refresh)
  assert.equal(recent.syncs(),1)
  assert.equal(recent.calls(),1)
  assert.ok(recent.view.find({label:'novo'}))
  assert.equal(recent.view.find(farol),null)
  const old=await open(()=>({status:'ok',mesa:{...parseMesa(raw)!,generated_at:'2026-01-01T00:00:00Z'}}),{mesaOpen:true},synced)
  assert.equal(old.syncs(),1)
  assert.ok(old.view.find({label:'novo'}))
  assert.ok(!old.text().includes('Buscando'))
  assert.ok(!needsFetch(now,Date.parse(now)+4*60000))
  assert.ok(needsFetch(now,Date.parse(now)+6*60000))
  const unset=await open(ok,{mesaOpen:true},()=>({sync:'unset',reply:ok()}))
  await unset.view.press(refresh)
  assert.match(unset.text(),/Sem origem/)
  assert.ok(unset.view.find(farol))
  for(const {view} of [recent,old,unset]) { assert.deepEqual(view.errors,[]); assert.deepEqual(view.warnings,[]) }
})

test('worker lê só o arquivo local e distingue ausente de inválido',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'mesa-worker-'))
  const file=join(dir,'mesa.json')
  process.env.PROJECT_EXPLORER_MESA_FILE=file
  try {
    const worker=await mountWorker(main,{host:mockHost({capabilities:['workspace:read','workspace:write','agent:read']})})
    assert.deepEqual(await worker.request('mesa'),{status:'missing'})
    writeFileSync(file,'{quebrado')
    assert.deepEqual(await worker.request('mesa'),{status:'invalid'})
    writeFileSync(file,JSON.stringify(raw))
    const reply=await worker.request('mesa') as MesaReply
    assert.ok(reply.status==='ok' && reply.mesa.projects.length===2)
    const saved=await worker.request('mesaSync') as MesaSync
    assert.equal(saved.sync,'unset')
    assert.ok(saved.reply.status==='ok' && saved.reply.mesa.projects.length===2)
    assert.deepEqual(worker.host.calls,[])
  } finally {
    delete process.env.PROJECT_EXPLORER_MESA_FILE
    rmSync(dir,{recursive:true,force:true})
  }
})
