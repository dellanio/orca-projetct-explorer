import test from 'node:test'
import assert from 'node:assert/strict'
import { category, projectView, activity } from '../plugin/src/model.ts'

const preferences = { favorites: ['one'], categories: {}, expanded: [] }
const rows = ['working','done','waiting'].map((state, index) => ({
  id: String(index), title:['Música','Caminho','Farol'][index], state, workspace:'studio', at:index
}))
const projects = [
  {id:'one',name:'game-lanterna',category:category('game-lanterna'),rows,partial:false},
  {id:'two',name:'blank',category:category('blank'),rows:[],partial:false}
]
test('project visibility, pending totals and activity order', () => {
  const view = projectView(projects,preferences,'','all',false)
  assert.equal(view.projects.length,2)
  assert.equal(view.counts.waiting,1)
  assert.deepEqual(activity(view.projects).map(e=>e.row.state),['waiting','working','done'])
})
test('nested search, favorites and empty projects', () => {
  const result = projectView(projects,preferences,'musica','working',true)
  assert.equal(result.projects.length,1)
  assert.equal(result.projects[0].rows[0].id,'0')
  assert.equal(result.projects[0].pending,1)
  assert.equal(projectView(projects,preferences,'blank','all',false).projects[0].rows.length,0)
  assert.equal(projectView(projects,preferences,'blank','done',false).projects.length,0)
})
test('manual grouping overrides conservative classification', () => {
  const view = projectView(projects,{...preferences,categories:{one:'Sites'}},'Sites','all',false)
  assert.equal(view.projects[0].category,'Sites')
  assert.equal(projects[0].category,'Games')
  assert.deepEqual(preferences.expanded,[])
})
