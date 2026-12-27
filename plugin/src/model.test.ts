import { assert, test } from 'orca/testing'
import { category, normalize, projectView, type Project, type Preferences } from './model'

const red: Project = {
  id: 'red', name: 'game-lanterna', category: 'Games', partial: false,
  rows: [
    { id: 'a', title: 'Ajuste das lanternas', workspace: 'w', state: 'waiting', at: 3 },
    { id: 'b', title: 'Iluminação', workspace: 'w', state: 'working', at: 2 },
    { id: 'c', title: 'Revisão da água', workspace: 'w', state: 'done', at: 4 }
  ]
}
const empty: Project = { id: 'e', name: 'vazio', category: 'A classificar', rows: [], partial: false }
const prefs: Preferences = { favorites: ['red'], expanded: [], categories: {} }
const view = (q = '', status = 'all', favorites = false) => projectView([empty, red], prefs, q, status, favorites)

test('normaliza acentos e classifica por palavras e metadados conservadores', () => {
  assert.equal(normalize(' ÁGUA '), 'agua')
  for (const [name, expected] of [['game-lanterna','Games'], ['app-erp','Sistemas'], ['demo.dev','Sites'],
      ['tool-cli','Ferramentas'], ['bot-agenda','Automações'], ['gameiro','A classificar']]) {
    assert.equal(category(name), expected)
  }
  assert.equal(category('incerto', 'samples/games/repo'), 'Games')
})
test('sem sessão continua no catálogo e não vira turno terminado', () => {
  assert.equal(view().projects.length, 2)
  assert.equal(view().counts.done, 1)
  assert.equal(view('', 'done').projects.length, 1)
  assert.equal(view('vazio').projects[0].rows.length, 0)
})
test('filtra várias conversas de um workspace sem alterar expansão ou totais de pendências', () => {
  assert.equal(view('LANTERNA').projects[0].rows.length, 3)
  assert.equal(view('iluminacao').projects[0].rows[0].id, 'b')
  assert.equal(view('iluminacao').projects[0].pending, 1)
  assert.equal(view('', 'waiting', true).projects[0].rows.length, 1)
  assert.equal(view('', 'all', true).projects.length, 1)
  assert.deepEqual(prefs.expanded, [])
})
test('correção manual prevalece na busca e na árvore', () => {
  const result = projectView([red], { ...prefs, categories: { red: 'Sistemas' } }, 'sistemas', 'all', false)
  assert.equal(result.projects[0].category, 'Sistemas')
  assert.equal(red.category, 'Games')
})
test('cem projetos, mil conversas e título longo continuam pesquisáveis', () => {
  const many = Array.from({ length: 100 }, (_, i) => ({ ...red, id: String(i), rows:
    Array.from({length: 10}, (_, j) => ({...red.rows[0], id: String(j), title: 'á'.repeat(180) + i + '-' + j})) }))
  const found = projectView(many,prefs,'99-8','all',false)
  assert.equal(found.counts.waiting, 1000)
  assert.equal(found.projects.length, 1)
  assert.equal(found.projects[0].rows.length, 1)
})

test('zero, um ou vários workspaces antes da busca, com títulos iguais, vazios e IDs duplicados',()=>{
  const a={...red.rows[0],workspaceName:'Oficina'}
  const b={...a,id:'z',workspace:'w2',workspaceName:'Estúdio'}
  const c={...a,id:'none',workspace:'w3',workspaceName:'Arquivo',state:'empty' as const,title:'Arquivo'}
  const project = {...red,rows:[a,b,c,a]}
  const all = projectView([project,empty],prefs,'','all',false)
  assert.equal(all.projects[1].workspaceCount,0)
  assert.equal(all.projects[0].workspaceCount,3)
  assert.equal(all.projects[0].groups.length,3)
  assert.equal(all.projects[0].pending,2)
  assert.equal(all.counts.waiting,2)
  const found=projectView([project],prefs,'estudio','waiting',false).projects[0]
  assert.equal(found.workspaceCount,3)
  assert.equal(found.groups.length,1)
  assert.equal(found.groups[0].id,'w2')
  assert.equal(found.groups[0].pending,1)
  assert.equal(view('iluminacao').projects[0].workspaceCount,1)
})
