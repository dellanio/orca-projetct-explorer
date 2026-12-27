import { defineCheck, hostError } from 'orca/testing'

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
export default defineCheck({
  arvore:{results, persisted:{plugin:{prefs}}},
  pendencias:{results, persisted:{plugin:{prefs,mode:'activity',status:'waiting'}}},
  vazio:{results:{'project.list':{projects:[],truncated:false},'workspace.list':{workspaces:[],truncated:false}}},
  parcial:{results:{...results,'agents.list':hostError('timeout')}},
  falha:{results,events:[{event:'agent.status.changed',payload:{
    workspaceId:'w',paneKey:'pane',terminalId:'t2',state:'done',receivedAt:5,
    mainAgent:{state:'done',outcome:'failure',stateStartedAt:5}
  }}]}
})
