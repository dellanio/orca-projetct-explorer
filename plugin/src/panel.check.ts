import { defineCheck, hostError } from 'orca/testing'
import type { MesaReply, MesaSync } from './mesa'

const project = {id:'red',name:'game-lanterna',kind:'git',hostId:'local',path:'sample'}
const results = {
  'project.list': {projects:[project, { ...project,id:'s',name:'site-lab' },{ ...project,id:'e',name:'outro' }],truncated:false},
  'workspace.list': {workspaces:[{id:'w',name:'Frente',kind:'worktree',branch:'main',hostId:'local',path:'sample',projectId:'red'}],truncated:false},
  'agents.list': {agents:[
    {title:'Ajuste das lanternas',agent:'demo',state:'waiting',stateStartedAt:3,terminalId:'t'},
    {title:'Iluminação do cais',agent:'demo',state:'working',stateStartedAt:2,terminalId:null,sessionId:'s'},
    {title:'Limites da ponte',agent:'demo',state:'done',stateStartedAt:1,terminalId:'t2'}
  ]}
}
const prefs = { favorites:['red'], expanded:['c:Games','p:red'], categories:{} }
// Fictional projects for light, dark and high-volume checks.
const projects=['api-aurora','bot-farol','site-orbita','game-lanterna'].map((name,i)=>({
  ...project,name,id:'p'+i,path:'sample/'+i
}))
const workspaces=['Principal','Entrada','Rotinas','Arquivo','Entrega','Rascunhos'].map((name,i)=>({
  ...results['workspace.list'].workspaces[0],id:'w'+i,name,projectId:'p'+[0,1,1,1,1,2][i]
}))
const waiting='Revisar permissões'
const working='Sincronizar o catálogo e validar o histórico completo de atualizações do pedido'
const demo={
  'project.list':{projects,truncated:false},
  'workspace.list':{workspaces,truncated:false},
  'agents.list':({workspaceId}:{workspaceId:string})=>{
    const rows:Record<string,string[]>={w0:[working],w1:['Importar eventos','Gerar resumo','Conferir arquivos','Enviar relatório'],
      w2:['Atualizar índice','Comparar versões'],w3:[],w4:['Ler fila'],w5:Array.from({length:20},(_,i)=>'Página '+(i+1))}
    return {agents:rows[workspaceId].map((title,i)=>({
      title,agent:'demo',state:workspaceId==='w0'||(workspaceId==='w1'&&i<2)?'working':'done',
      terminalId:workspaceId+'-'+i,stateStartedAt:100-i
    }))}
  }
}
const overview={...demo,'agents.list':(input:{workspaceId:string})=>{
  const r=demo['agents.list'](input)
  if(input.workspaceId==='w2') r.agents.unshift({title:waiting,agent:'demo',state:'waiting',terminalId:'note',stateStartedAt:200})
  return r
}}
const open={favorites:['p1'],categories:{},expanded:['c:Games','c:Sistemas','c:Automações','p:p0','p:p1','w:w1','w:w2']}
const filtered={
  ...demo,
  'workspace.list':{workspaces:workspaces.filter(w=>['w0','w1','w5'].includes(w.id)),truncated:false},
  'agents.list':(input:{workspaceId:string})=>{
    const r=demo['agents.list'](input)
    if(input.workspaceId==='w5') r.agents.push(...demo['agents.list']({workspaceId:'w2'}).agents)
    return r
  }
}
const active={results:filtered,persisted:{plugin:{status:'working'}}}
const full={results:overview,persisted:{plugin:{prefs:open}}}
const recent={results:overview,persisted:{plugin:{prefs:open,mode:'activity'}}}
const pending={results:overview,persisted:{plugin:{prefs:open,status:'waiting'}}}
const volume={results:{...results,
  'workspace.list':{workspaces:Array.from({length:10},(_,i)=>({...results['workspace.list'].workspaces[0],id:'test'+i,name:'Grupo '+i})),truncated:false},
  'agents.list':{agents:Array.from({length:35},(_,i)=>({
  title:'Solicitação '+i,agent:'demo',state:i<12?'waiting':i<25?'working':'done',
  terminalId:'vol-'+i,stateStartedAt:i
}))}},persisted:{plugin:{status:'waiting'}}}
// Fictional work board reading for the section below the tree.
const board:MesaReply&{status:'ok'}={status:'ok',mesa:{queue_sha:'0'.repeat(40),generated_at:'2030-01-01T12:00:00Z',skipped:0,projects:[
  {id:'farol',repo:'demo/farol',omitted:0,tasks:[
    {id:'001',title:'Escolher a cor da lanterna antes de publicar a versão nova',status:'waiting',waitReason:'needs_input',
      assignee:'lider-demo',executor:'claude',environment:'Local',machine:'maquina-demo',
      blockers:['Falta a decisão sobre a cor: as duas opções passaram na revisão, mas só uma combina com a identidade do projeto de demonstração.','A arte final está fora da pasta permitida.'],questions:['Azul ou verde?']},
    {id:'002',title:'Publicar demonstração',status:'done',environment:'Nuvem',blockers:[],questions:[],
      pr:'https://github.com/demo/farol/pull/7'},
    {id:'003',title:'Ideia futura',status:'pending',blockers:[],questions:[]},
    {id:'004',title:'Conferir o brilho no cais',status:'in-progress',executor:'claude',blockers:[],questions:[]}
  ]},
  {id:'ponte',repo:'demo/ponte',omitted:0,tasks:[]}
]}}
// A scenario must never reach the real queue file or Git.
const reading=(reply:MesaReply,sync:MesaSync['sync']='ok')=>({mesa:()=>reply,mesaSync:():MesaSync=>({sync,reply})})
const mesa={results,requests:reading(board),persisted:{plugin:{prefs,mesaOpen:true}}}
const mesaFoco={...mesa,persisted:{plugin:{prefs,mesaOpen:true,localOpen:false}}}
const mesaMinimizada={...mesa,persisted:{plugin:{prefs,mesaOpen:false}}}
const old:MesaReply={status:'ok',mesa:{...board.mesa,generated_at:'2026-01-01T12:00:00Z'}}
const mesaAtrasada={...mesaFoco,requests:reading(old)}
const missing:MesaReply={status:'missing'}
const mesaAusente={...mesa,requests:reading(missing,'unset')}
const offline=reading(missing,'unset')
const scenarios={
  mesa, mesaClaro:{...mesa,theme:'light'}, mesaAusente, mesaFoco, mesaAtrasada, mesaMinimizada,
  trabalhando:active, trabalhandoClaro:{...active,theme:'light'},
  painel:full, painelClaro:{...full,theme:'light'},
  recente:recent, recenteClaro:{...recent,theme:'light'},
  aguardando:pending, aguardandoClaro:{...pending,theme:'light'},
  fechado:{results:overview}, fechadoClaro:{results:overview,theme:'light'},
  volume, volumeClaro:{...volume,theme:'light'},
  arvore:{results, persisted:{plugin:{prefs}}},
  pendencias:{results, persisted:{plugin:{prefs,mode:'activity',status:'waiting'}}},
  vazio:{results:{'project.list':{projects:[],truncated:false},'workspace.list':{workspaces:[],truncated:false}}},
  parcial:{results:{...results,'agents.list':hostError('timeout')}},
  falha:{results,events:[{event:'agent.status.changed',payload:{
    workspaceId:'w',paneKey:'pane',terminalId:'t2',state:'done',receivedAt:5,
    mainAgent:{state:'done',outcome:'failure',stateStartedAt:5}
  }}]}
}
export default defineCheck(Object.fromEntries(Object.entries(scenarios).map(([name,scenario])=>
  [name,{requests:offline,...scenario}])) as Parameters<typeof defineCheck>[0])
