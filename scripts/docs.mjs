import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {resolve, dirname} from 'node:path'

const docs=['README.md','README.pt-BR.md','CONTRIBUTING.md','SECURITY.md']
const guides=[]
for(const doc of docs){
  const s=readFileSync(doc,'utf8')
  const links=[...s.matchAll(/\]\(([^)]+)\)|(?:src|href)="([^"]+)"/g)].map(m=>m[1]??m[2])
  for(const path of links.filter(p=>!p.startsWith('https://'))){
    const file=resolve(dirname(doc),path)
    assert.ok(existsSync(file),doc+' → '+path)
    if(path.endsWith('.png')) assert.equal(readFileSync(file).subarray(1,4).toString(),'PNG')
  }
  if(doc.startsWith('README')){
    const {version,engines,capabilities}=JSON.parse(readFileSync('plugin/orca-plugin.json','utf8'))
    assert.ok(s.includes(version) && s.includes(engines.orca.slice(2)))
    for(const {kind} of capabilities) assert.ok(s.includes(kind))
    assert.ok(links.includes('plugin/') && links.includes('preview/project-explorer.html'))
    for(const label of ['+ Expandir todos','− Retrair todos','Limpar filtros','Atividade']) assert.ok(s.includes(label))
    const images=links.filter(link=>link.endsWith('.png')).sort()
    assert.equal(new Set(images).size,6)
    const commands=[...s.matchAll(/```powershell\r?\n([^]+?)```/g)].map(m=>m[1])
    assert.ok(commands.some(block=>block.includes('plugin dev load ./plugin --json')))
    guides.push({images,commands})
    assert.ok(links.includes(doc===docs[0]?docs[1]:docs[0]))
  }
}
assert.deepEqual(guides[0],guides[1])
console.log('Local links, captures, versions and permissions verified.')
