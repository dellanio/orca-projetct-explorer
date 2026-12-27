import { assert, test, mockHost, mountWorker, hostError } from 'orca/testing'
import * as main from './worker'

const workspace = { id:'w', name:'Frente', kind:'worktree', branch:'main', hostId:'local', path:'repo', projectId:'p' }
const hostData = {
  'project.list': { projects: [
    {id:'p',name:'game-lanterna',kind:'git',path:'repo',hostId:'local'},
    {id:'e',name:'Outro',kind:'git',path:'vazio',hostId:'local'}
  ], truncated:false },
  'workspace.list': { workspaces:[workspace], truncated:false },
  'agents.list': { agents:[
    {terminalId:'t', title:'Resumo', state:'blocked', agent:'demo', stateStartedAt:1},
    {terminalId:null, sessionId:'s', title:'Outra conversa', state:'done', agent:'demo', stateStartedAt:2}
  ] },
  'workspace.open':{opened:true}, 'terminal.focus':{focused:true}
}
async function start(results:Record<string,unknown>={}) {
  const host=mockHost({ capabilities:['workspace:read','workspace:write','agent:read'], results: {...hostData,...results} })
  return mountWorker(main,{host})
}
test('descobre projetos e múltiplas conversas e só navega no clique',async()=>{
  const w=await start()
  const snap=await w.request('catalog')
  assert.equal(snap.projects.length,2)
  const [red,empty]=snap.projects
  assert.equal(red.rows.length,2)
  assert.equal(red.rows[0].state,'waiting')
  assert.equal(red.rows[0].environment,'Local')
  assert.equal(empty.rows.length,0)
  assert.deepEqual(w.host.calls.map(c=>c.method),['project.list','workspace.list','agents.list'])
  assert.deepEqual(w.host.callsOf('agents.list')[0],{workspaceId:'w'})
  assert.equal((await w.request('focus',{workspace:'w',terminal:'t'})).result,'terminal')
  assert.equal((await w.request('focus',{workspace:'w'})).result,'workspace')
  assert.deepEqual(w.host.calls.slice(-2).map(c=>c.method),['terminal.focus','workspace.open'])
  assert.deepEqual(w.refusals,[])
})
test('não desvia o foco quando outro clique venceu',async()=>{
  const w=await start({'terminal.focus':{focused:false}})
  await w.request('catalog')
  assert.equal((await w.request('focus',{workspace:'w',terminal:'t'})).result,'missed')
  assert.equal(w.host.callsOf('workspace.open').length,0)
})
test('uma falha de consulta mantém projetos e indica dados parciais',async()=>{
  const w=await start({'agents.list':hostError('timeout')})
  const snap=await w.request('catalog')
  assert.equal(snap.projects.length,2)
  assert.equal(snap.projects[0].rows[0].state,'unknown')
  assert.ok(snap.warnings.length)
})
test('pastas sem vínculo ficam visíveis e SSH não é evidência de VPS',async()=>{
  const w=await start({'project.list':hostError('unavailable'),
    'workspace.list':{workspaces:[{...workspace,hostId:'ssh:a',projectId:null}],truncated:true},
    'agents.list':{agents:[]}})
  const snap=await w.request('catalog')
  assert.equal(snap.projects.length,1)
  assert.equal(snap.projects[0].rows[0].state,'empty')
  assert.equal(snap.projects[0].rows[0].environment,undefined)
  assert.ok(snap.warnings.length)
})
test('uma frente sem agente usa status explícito sem criar título de conversa',async()=>{
  const w=await start({'workspace.list':{workspaces:[{...workspace,status:{state:'permission',unread:false,terminalCount:1,lastActivityAt:1}}],truncated:false},
    'agents.list':{agents:[]}})
  const row=(await w.request('catalog')).projects[0].rows[0]
  assert.equal(row.state,'waiting')
  assert.equal(row.title,'Frente')
})
