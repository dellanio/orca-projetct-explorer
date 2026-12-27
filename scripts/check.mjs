import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const cli = process.env.ORCA_CLI_COMMAND
assert.ok(cli, 'Abra o workspace no Orca para usar o CLI desta versão.')
function run(action) {
  const raw = execFileSync(cli,['plugin',action,'plugin','--json'], {
    encoding:'utf8', stdio:['ignore','pipe','inherit'], windowsHide:true
  })
  const answer = JSON.parse(raw)
  assert.ok(answer.ok, raw)
  return answer.result
}
run('types')
execFileSync(process.execPath,['node_modules/typescript/bin/tsc','-p','plugin'],{stdio:'inherit'})
assert.ok(run('validate').valid)
const {plugin} = run('inspect')
assert.match(plugin.pluginKey,/^[a-z0-9-]+\.project-explorer$/i)
assert.deepEqual(plugin.grants.capabilities.map(c=>c.kind).sort(),['agent:read','workspace:read','workspace:write'])
assert.deepEqual(plugin.grants.contributions.map(c=>c.kind),['panels'])
run('test')
const {panels} = run('check')
const rendered = {}
for(const p of panels){
  assert.deepEqual(p.issues,[])
  assert.deepEqual(p.warnings,[])
  const output=JSON.stringify(p.tree)
  assert.doesNotMatch(output,/Não foi possível atualizar/)
  rendered[p.scenario]=output
}
assert.match(rendered.arvore,/Ajuste das lanternas/)
assert.match(rendered.arvore,/Iluminação do cais/)
assert.match(rendered.arvore,/Turno terminado/)
assert.match(rendered.pendencias,/Ajuste das lanternas/)
assert.doesNotMatch(rendered.pendencias,/Iluminação do cais/)
assert.match(rendered.vazio,/Nenhum projeto disponível/)
assert.match(rendered.parcial,/Algumas conversas estão indisponíveis/)
assert.match(rendered.falha,/Problemas/)
console.log('Tipos, manifesto, permissões, testes e cenários do Orca OK.',Object.keys(rendered))
