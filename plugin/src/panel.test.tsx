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
const expandAll={label:'Expandir todos'}
const collapseAll={label:'Retrair todos'}

function mixedTree() {
  const seed=structuredClone(snapshot)
  const single=seed.projects[0]
  seed.projects.push({...single,id:'multi',name:'Múltiplo',rows:[
    {...single.rows[0],id:'x',workspace:'first',terminal:'tx',title:'Conferir fila'},
    {...single.rows[1],id:'y',workspace:'second',title:'Revisar fila'},
    {id:'z',workspace:'third',state:'empty',title:'Arquivo',at:0}
  ]})
  return seed
}

test('os dois botões alcançam níveis ocultos, sem abrir conversas nem reabrir filhos retraídos',async()=>{
  const {view,text,clicks}=await open(mixedTree())
  assert.match(text(),/"tooltip":"Expandir todos"/)
  assert.match(text(),/"tooltip":"Retrair todos"/)
  assert.deepEqual(view.expandedOf(tree),[])
  for(let i=0;i<2;i++){
    await view.press(expandAll)
    assert.deepEqual([...view.expandedOf(tree)].sort(),['c:Games','c:Sites','p:multi','p:red','w:first','w:second','w:third'])
    assert.match(text(),/"key":"r:a"/)
    assert.match(text(),/"key":"r:z"/)
    assert.ok(!text().includes('"key":"w:w"'))
  }
  await view.collapse(tree,'c:Games')
  for(let i=0;i<2;i++){
    await view.press(collapseAll)
    assert.deepEqual(view.expandedOf(tree),[])
    assert.ok(!text().includes('"key":"p:'))
  }
  await view.expand(tree,'c:Games')
  assert.deepEqual(view.expandedOf(tree),['c:Games'])
  await view.expand(tree,'p:multi')
  assert.ok(!text().includes('"key":"r:'))
  await view.expand(tree,'w:first')
  assert.match(text(),/Conferir fila/)
  assert.deepEqual(clicks,[])
  await view.selectItem(tree,'r:x')
  assert.deepEqual(clicks,[{workspace:'first',terminal:'tx'}])
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
})

test('busca e estado limitam expansão, inclusive quando os resultados mudam ao vivo',async()=>{
  const {view,text,clicks}=await open(mixedTree())
  await view.expand(tree,'c:Sites')
  await view.type({label:'Buscar projetos e conversas'},'fila')
  await view.press({testId:'filter:waiting'})
  assert.deepEqual(view.expandedOf(tree),['c:Games','p:multi','w:first'])
  await view.press(collapseAll)
  await view.expand(tree,'c:Games')
  assert.deepEqual(view.expandedOf(tree),['c:Games'])
  await view.expand(tree,'p:multi')
  assert.ok(!text().includes('"key":"r:x"'))
  await view.press(collapseAll)
  await view.emit('agent.status.changed',{workspaceId:'first',paneKey:'pane',terminalId:'tx',state:'working',receivedAt:10})
  assert.match(text(),/Nenhum resultado/)
  await view.press(expandAll)
  await view.emit('agent.status.changed',{workspaceId:'first',paneKey:'pane',terminalId:'tx',state:'waiting',receivedAt:11})
  assert.deepEqual(view.expandedOf(tree),[])
  await view.press(expandAll)
  assert.deepEqual(view.expandedOf(tree),['c:Games','p:multi','w:first'])
  assert.match(text(),/Conferir fila/)
  assert.ok(!text().includes('Revisar fila'))
  assert.equal(view.persisted.plugin.status,'waiting')
  await view.press({text:'Limpar filtros'})
  assert.deepEqual(view.expandedOf(tree),['c:Sites'])
  assert.deepEqual(clicks,[])
  assert.deepEqual(view.errors,[])
})

test('favoritos preservam os demais ramos, a classificação e os controles de Atividade',async()=>{
  const {view,text,clicks}=await open(mixedTree())
  await view.press(expandAll)
  await view.selectItem(tree,'p:red')
  await view.press({label:'Favoritar projeto'})
  await view.select({label:'Categoria'},'Sites')
  await view.collapse(tree,'w:second')
  const before=structuredClone(view.persisted.plugin.prefs)
  await view.press({testId:'filter:favorites'})
  await view.press(collapseAll)
  assert.deepEqual(view.expandedOf(tree),[])
  await view.press(expandAll)
  assert.deepEqual(view.expandedOf(tree),['c:Sites','p:red'])
  assert.ok(!text().includes('Múltiplo'))
  await view.press(collapseAll)
  await view.press({testId:'filter:favorites'})
  assert.deepEqual(view.persisted.plugin.prefs,before)
  assert.ok(view.expandedOf(tree).includes('w:first'))
  assert.ok(!view.expandedOf(tree).includes('w:second'))
  await view.press({text:'Atividade'})
  assert.ok(!/Expandir todos|Retrair todos/.test(text()))
  assert.match(text(),/Conferir fila/)
  assert.deepEqual(clicks,[])
  assert.deepEqual(view.errors,[])
})

test('catálogo vazio aceita ações repetidas sem efeito',async()=>{
  const {view,text,clicks}=await open({projects:[],warnings:[]})
  for(const action of [expandAll,expandAll,collapseAll,collapseAll]) await view.press(action)
  assert.match(text(),/Nenhum projeto disponível/)
  assert.deepEqual(clicks,[])
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
})

test('nova ramificação não reabre seleção retraída e + recupera detalhes sem navegar',async()=>{
  const seed=structuredClone(snapshot)
  const {view,text,clicks}=await open(seed)
  await view.press(expandAll)
  await view.press({testId:'details:r:a'})
  await view.press(collapseAll)
  seed.projects[0].rows.push({id:'extra',workspace:'new',state:'empty',title:'Nova',at:0})
  await view.press({label:'Atualizar'})
  await view.expand(tree,'c:Games')
  await view.expand(tree,'p:red')
  assert.deepEqual(view.expandedOf(tree),['c:Games','p:red'])
  await view.press(expandAll)
  assert.match(text(),/"selected":"r:a"/)
  assert.match(text(),/"key":"r:extra"/)
  assert.deepEqual(clicks,[])
  assert.deepEqual(view.errors,[])
})

test('três frentes em dois projetos, filtro atual e totais locais sem confundir catálogo',async()=>{
  const projects=structuredClone(snapshot.projects)
  const p=projects[0]
  p.rows.push({...p.rows[1],id:'c',state:'done'},{...p.rows[1],id:'d',title:'Revisar água'})
  projects[1].rows.push({...p.rows[1],id:'e',workspace:'other',title:'Outra frente'})
  const {view,text}=await open({projects,warnings:[]})
  await view.press({testId:'filter:working'})
  assert.match(text(),/2 projetos.*3 frentes/)
  assert.match(text(),/2 de 4/)
  assert.match(text(),/active-dark\.png|active-light\.png/)
  assert.equal((text().match(/"key":"r:/g)||[]).length,3)
  await view.type({label:'Buscar projetos e conversas'},'outra')
  assert.match(text(),/1 projeto.*1 frente/)
  assert.match(text(),/Outra frente/)
  assert.ok(!text().includes('Revisar água'))
  await view.press({text:'Limpar filtros'})
  assert.deepEqual(view.expandedOf(tree),[])
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.warnings,[])
})

test('o estado dá acesso ao título inteiro sem abrir a conversa e acompanha a expansão',async()=>{
  const source=structuredClone(snapshot)
  const title='Planejar '+ 'entrega '.repeat(70)+'fim'
  source.projects[0].rows[1].title=title
  const {view,text,clicks}=await open(source)
  await view.press({testId:'filter:working'})
  await view.press({testId:'details:r:b'})
  assert.ok(text().includes(title))
  assert.deepEqual(clicks,[])
  await view.press({label:'Fechar detalhes'})
  await view.collapse(tree,'p:red')
  assert.ok(!text().includes('status:r:b'))
  await view.expand(tree,'p:red')
  assert.ok(text().includes('status:r:b'))
  await view.selectItem(tree,'r:b')
  assert.deepEqual(clicks,[{workspace:'w'}])
  assert.deepEqual(view.errors,[])
  assert.deepEqual(view.refusals,[])
})

test('guia e coluna de estado respeitam os limites da API na fronteira do modo compacto',async()=>{
  const source=structuredClone(snapshot)
  source.projects[0].rows=Array.from({length:248},(_,i)=>({...snapshot.projects[0].rows[1],
    id:'row'+i,title:'Uma conversa de teste '+i+'x'.repeat(150)}))
  const {view,text}=await open(source)
  await view.press({testId:'filter:working'})
  assert.match(text(),/status:r:row247/)
  source.projects[0].rows.push({...source.projects[0].rows[0],id:'row248'})
  await view.press({label:'Atualizar'})
  assert.match(text(),/Trabalhando · Uma conversa de teste/)
  assert.deepEqual(view.refusals,[])
  assert.deepEqual(view.warnings,[])
})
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
  await view.press({testId:'filter:waiting'})
  assert.match(text(),/Ajuste das lanternas/)
  assert.ok(!text().includes('Iluminação do cais'))
  await view.selectItem(tree,'r:a')
  assert.equal(clicks[0].terminal,'t')
  await view.press({testId:'filter:waiting'})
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
  await view.press({testId:'filter:favorites'})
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
  await view.press({testId:'filter:waiting'})
  assert.ok(view.expandedOf(tree).includes('w:w'))
  assert.ok(!text().includes('"key":"w:x"'))
  await view.press({testId:'filter:waiting'})
  rows.pop()
  await view.press({label:'Atualizar'})
  assert.ok(!text().includes('"key":"w:w"'))
  assert.match(text(),/"key":"r:a"/)
  assert.match(JSON.stringify(view.persisted.plugin),/"favorites":\["red"\]/)
  assert.deepEqual(view.errors,[])
})
