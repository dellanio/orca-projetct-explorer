import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'
import type { Snapshot, Target } from './protocol'

const snapshot: Snapshot = {warnings:[],projects:[
  {name:'game-lanterna',id:'red',category:'Games',partial:false,rows:[
    {id:'a',title:'Ajuste das lanternas',state:'waiting',workspace:'w',terminal:'t',at:1},
    {id:'b',title:'Iluminação do cais',state:'working',workspace:'w',at:2}
  ]},
  {name:'Outro',id:'empty',category:'Sites',partial:false,rows:[]}
]}
const tree={type:'Tree'}
async function open(seed=snapshot){
  const clicks:Target[]=[]
  const host=mockHost({capabilities:['workspace:read','agent:read'],requests:{
    catalog:()=>structuredClone(seed),
    focus:target=>{clicks.push(target);return {result:target.terminal?'terminal':'workspace'}}
  }})
  const view=await mount(panel,{host})
  const text=()=>JSON.stringify(view.tree())
  return {view,text,clicks}
}

test('busca abre ramos e restaura expansão, filtra, foca sem lançar sessão',async()=>{
  const {view,text,clicks}=await open()
  await view.expand(tree,'c:Games')
  await view.type({label:'Buscar projetos e conversas'},'iluminacao')
  assert.match(text(),/"expanded":\["c:Games","p:red"\]/)
  assert.ok(view.expandedOf(tree).includes('p:red'))
  assert.match(text(),/Iluminação do cais/)
  assert.ok(!text().includes('Ajuste das lanternas'))
  await view.type({label:'Buscar projetos e conversas'},'',{replace:true})
  assert.deepEqual(view.expandedOf(tree),['c:Games'])
  await view.press({text:/Precisa de você/})
  assert.match(text(),/Ajuste das lanternas/)
  assert.ok(!text().includes('Iluminação do cais'))
  await view.selectItem(tree,'r:a')
  assert.equal(clicks[0].terminal,'t')
  await view.press({text:/Precisa de você/})
  await view.expand(tree,'p:red')
  await view.selectItem(tree,'r:b')
  assert.equal(clicks[1].workspace,'w')
  assert.match(text(),/Escolha o chat/)
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
  assert.deepEqual(view.refusals,[])
})
test('salva categoria, favorito e expansão e reconhece projeto sem sessão',async()=>{
  const {view,text}=await open()
  await view.expand(tree,'c:Sites')
  await view.selectItem(tree,'p:empty')
  assert.match(text(),/Sem sessão/)
  await view.press({label:'Favoritar projeto'})
  await view.select({label:'Categoria'},'Sistemas')
  await view.press({text:/Favoritos/})
  assert.match(text(),/Outro/)
  assert.ok(!text().includes('game-lanterna'))
  const stored=JSON.stringify(view.persisted.plugin)
  assert.match(stored,/empty/)
  assert.match(stored,/Sistemas/)
  assert.match(stored,/c:Sites/)
})
test('atividade reage a falha explicitamente confirmada e a limpa no próximo turno',async()=>{
  const {view,text}=await open()
  await view.press({text:'Atividade'})
  assert.match(text(),/Ajuste das lanternas/)
  assert.ok(!text().includes('Problemas'))
  const base={workspaceId:'w',paneKey:'pane',terminalId:'t',receivedAt:10}
  await view.emit('agent.status.changed',{...base,state:'done',mainAgent:{state:'done',outcome:'failure',stateStartedAt:9}})
  assert.match(text(),/Problemas/)
  await view.emit('agent.status.changed',{...base,receivedAt:11,state:'working'})
  assert.ok(!text().includes('Problemas'))
})

test('o painel pesquisa uma coleção de 100 projetos e mil conversas',async()=>{
  const seed={warnings:[], projects:Array.from({length:100},(_,i)=>({
    ...snapshot.projects[0],id:String(i),name:'game-'+i,
    rows:Array.from({length:10},(_,j)=>({...snapshot.projects[0].rows[0],id:i+'-'+j,
      title:'Conversa '+i+'-'+j+' '+ 'a'.repeat(300), terminal:i+'-'+j}))
  }))}
  const {view,text}=await open(seed)
  await view.type({label:'Buscar projetos e conversas'},'Conversa')
  assert.match(text(),/Conversa 0-0/)
  await view.type({label:'Buscar projetos e conversas'},' 99-9')
  assert.match(text(),/Conversa 99-9/)
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
  assert.deepEqual(view.refusals,[])
})

test('1 → 3 → 1 mantém seleção e os destinos, com grupos recolhíveis e sem sessão',async()=>{
  const seed=structuredClone(snapshot)
  const p=seed.projects[0]
  p.rows.forEach(r=>{r.workspaceName='Manhã'})
  const {view,text,clicks}=await open(seed)
  await view.expand(tree,'c:Games')
  await view.expand(tree,'p:red')
  assert.ok(!text().includes('"key":"w:w"'))
  await view.selectItem(tree,'r:a')
  p.rows.push({...p.rows[0],id:'z',workspace:'w2',workspaceName:'Tarde',terminal:'t2'},
    {id:'v',state:'empty',title:'Arquivo',workspaceName:'Arquivo',workspace:'w3',at:0})
  await view.press({label:'Atualizar'})
  assert.match(text(),/"key":"w:w"/)
  assert.match(text(),/"selected":"r:a"/)
  assert.ok(view.expandedOf(tree).includes('w:w'))
  await view.expand(tree,'w:w2')
  await view.expand(tree,'w:w3')
  assert.match(text(),/Sem sessão/)
  await view.selectItem(tree,'r:z')
  assert.deepEqual(clicks[1],{workspace:'w2',terminal:'t2'})
  await view.collapse(tree,'w:w2')
  await view.type({label:'Buscar projetos e conversas'},'tarde')
  assert.ok(view.expandedOf(tree).includes('w:w2'))
  assert.ok(!text().includes('"key":"w:w"'))
  await view.type({label:'Buscar projetos e conversas'},'',{replace:true})
  assert.ok(!view.expandedOf(tree).includes('w:w2'))
  await view.selectItem(tree,'r:a')
  p.rows.splice(2)
  await view.press({label:'Atualizar'})
  assert.ok(!text().includes('"key":"w:w"'))
  assert.match(text(),/"selected":"r:a"/)
  assert.deepEqual(clicks[2],{workspace:'w',terminal:'t'})
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
})

test('1 → 2 → 1 retém categorias, favoritos e expansão do projeto',async()=>{
  const seed=structuredClone(snapshot)
  const {view,text}=await open(seed)
  await view.expand(tree,'c:Games')
  await view.expand(tree,'p:red')
  await view.selectItem(tree,'p:red')
  await view.press({label:'Favoritar projeto'})
  const rows=seed.projects[0].rows
  rows.push({id:'x',state:'empty',workspace:'x',title:'Nova',workspaceName:'Nova',at:0})
  await view.press({label:'Atualizar'})
  assert.match(text(),/"key":"w:x"/)
  await view.expand(tree,'w:w')
  await view.press({text:/Precisa de você/})
  assert.ok(view.expandedOf(tree).includes('w:w'))
  assert.ok(!text().includes('"key":"w:x"'))
  await view.press({text:/Precisa de você/})
  rows.pop()
  await view.press({label:'Atualizar'})
  assert.ok(!text().includes('"key":"w:w"'))
  assert.match(text(),/"key":"r:a"/)
  assert.match(JSON.stringify(view.persisted.plugin),/"favorites":\["red"\]/)
  assert.deepEqual(view.errors,[])
})
