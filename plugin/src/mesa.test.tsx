import { assert, mockHost, mount, mountWorker, test } from 'orca/testing'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as panel from './panel'
import * as main from './worker'
import { isStale, needsMe, parseMesa, type MesaReply } from './mesa'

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
const section={label:'Mesa de trabalho'}
const farol={label:'farol'}
const mine={label:'Precisa de mim'}

async function open(reply:() => MesaReply, persisted?:Record<string,unknown>) {
  let calls=0
  const host=mockHost({capabilities:['workspace:read','agent:read'],requests:{
    catalog:()=>({projects:[],warnings:[]}),
    mesa:()=>{calls++; return reply()}
  }})
  const view=await mount(panel,{host, ...(persisted?{persisted:{plugin:persisted}}:{})})
  return {view, text:()=>JSON.stringify(view.tree()), calls:()=>calls}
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

test('seção começa recolhida e só lê a projeção quando aberta',async()=>{
  const {view,text,calls}=await open(ok)
  assert.equal(calls(),0)
  await view.toggle(section)
  assert.equal(calls(),1)
  assert.match(text(),/farol/)
  assert.match(text(),/aaaaaaa/)
  assert.ok(!text().includes('Escolher cor'))
  assert.equal(view.persisted.plugin.mesaOpen,true)
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
  assert.deepEqual(view.refusals,[])
})

test('projeto expandido separa Acompanhamento e Backlog e mostra ausentes como ausentes',async()=>{
  const {view,text}=await open(ok,{mesaOpen:true})
  await view.toggle(farol)
  for(const part of ['001 · Publicar demonstração','002 · Escolher cor','Aguarda sua resposta','lider-demo','Local · maquina-demo',
    'Falta a cor','Azul ou verde?','Em espera · pausada','Nuvem','Concluída','Responsável: não informado','Ambiente: não informado',
    'https://github.com/demo/farol/pull/7']) assert.ok(text().includes(part),part)
  assert.ok(!text().includes('Ideia futura'))
  await view.select({type:'Tabs'},'backlog')
  assert.match(text(),/004 · Ideia futura/)
  assert.ok(!text().includes('Escolher cor'))
  await view.toggle(farol)
  assert.ok(!text().includes('Ideia futura'))
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
})

test('filtro Precisa de mim deixa só perguntas abertas',async()=>{
  const {view,text}=await open(ok,{mesaOpen:true})
  await view.toggle(mine)
  assert.equal(view.find({label:'ponte'}),null)
  await view.toggle(farol)
  assert.match(text(),/Escolher cor/)
  assert.ok(!text().includes('Publicar demonstração'))
  assert.ok(!text().includes('003 · Pausada'))
  await view.select({type:'Tabs'},'backlog')
  assert.match(text(),/Nenhuma tarefa nesta aba/)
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
  let fail=false
  const later=await open(()=>fail?{status:'invalid'}:ok(),{mesaOpen:true})
  fail=true
  await later.view.press({label:'Reler a Mesa'})
  assert.match(later.text(),/Desatualizado/)
  assert.match(later.text(),/farol/)
  assert.deepEqual(later.view.errors,[])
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
    assert.deepEqual(worker.host.calls,[])
  } finally {
    delete process.env.PROJECT_EXPLORER_MESA_FILE
    rmSync(dir,{recursive:true,force:true})
  }
})
