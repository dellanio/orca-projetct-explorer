import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { project, savedRemote } from '../plugin/src/projection.ts'

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
  '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8' })

function task(id, title, execution, assignee = 'lider-demo') {
  return `---\nid: "${id}"\ntitle: "${title}"\nassignee: "${assignee}"\n---\n\n## Objetivo\nTexto reservado que não sai.\n\n` +
    `<!-- ORCHESTRATOR:EXECUTION:START -->\n## Execução\n\n\`\`\`json\n${JSON.stringify(execution, null, 2)}\n\`\`\`\n<!-- ORCHESTRATOR:EXECUTION:END -->\n`
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'mesa-'))
  const source = join(root, 'source')
  const files = {
    'projects/_example.yaml': 'project: "exemplo"\nrepo: "demo/exemplo"\n',
    'projects/farol.yaml': 'project: "farol"\nrepo: "demo/farol"\n',
    'projects/sem-vinculo.yaml': 'project: "sem-vinculo"\n',
    'tasks/sem-vinculo/pending/001-x.md': task('001', 'Não aparece', { status: 'pending' }),
    'tasks/farol/waiting/002-b.md': task('002', 'Escolher cor', { status: 'waiting', wait_reason: 'needs_input',
      questions: ['Azul ou verde?'], execution_channel: 'local_host', execution_host: 'maquina-demo', provider: 'claude',
      blockers: [{ reason: 'Falta a cor', resolved: false }, { reason: 'Antigo', resolved: true }] }),
    'tasks/farol/waiting/003-c.md': task('003', 'Pausada', { status: 'waiting', wait_reason: 'paused', questions: ['antiga'] }),
    'tasks/farol/done/001-a.md': task('001', 'Publicar \\"demo\\"', { status: 'done', execution_channel: 'headless_cloud',
      pr_url: 'https://github.com/demo/farol/pull/7' }),
    'tasks/farol/pending/004-d.md': task('004', 'Depois', { status: 'pending', pr_url: 'javascript:alert(1)' }),
    'tasks/farol/pending/005-e.md': 'sem cabeçalho'
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(source, path)), { recursive: true })
    writeFileSync(join(source, path), text)
  }
  git(source, 'init', '-q', '-b', 'orchestrator/queue')
  git(source, 'add', '.')
  git(source, 'commit', '-qm', 'fila ficticia')
  return { root, source, sha: git(source, 'rev-parse', 'HEAD').trim() }
}

test('gera projeção mínima só dos projetos com vínculo canônico', async t => {
  const { root, source, sha } = fixture()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const out = join(root, 'saida', 'mesa.json')
  await project({ remote: source, mirror: join(root, 'espelho.git'), out })
  const text = readFileSync(out, 'utf8')
  const mesa = JSON.parse(text)
  assert.equal(mesa.schema_version, '1.0')
  assert.equal(mesa.queue_sha, sha)
  assert.ok(!Number.isNaN(Date.parse(mesa.generated_at)))
  assert.equal(mesa.skipped, 1)
  assert.deepEqual(mesa.projects.map(p => [p.id, p.repo]), [['farol', 'demo/farol']])
  const [a, b, c, d] = mesa.projects[0].tasks
  assert.deepEqual(a, { id: '001', title: 'Publicar "demo"', status: 'done', assignee: 'lider-demo',
    environment: 'Nuvem', pr: 'https://github.com/demo/farol/pull/7' })
  assert.deepEqual(b, { id: '002', title: 'Escolher cor', status: 'waiting', waitReason: 'needs_input', assignee: 'lider-demo',
    executor: 'claude', environment: 'Local', machine: 'maquina-demo', blockers: ['Falta a cor'], questions: ['Azul ou verde?'] })
  assert.equal(c.questions, undefined)
  assert.equal(d.pr, undefined)
  assert.equal(d.environment, undefined)
  assert.ok(!text.includes('Texto reservado'))
})

test('recusa gravar ou espelhar dentro de um repositório', async t => {
  const { root, source } = fixture()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const inside = join(source, 'mesa.json')
  await assert.rejects(() => project({ remote: source, mirror: join(root, 'espelho.git'), out: inside }), /reposit/)
  await assert.rejects(() => project({ remote: source, mirror: join(source, 'espelho.git'), out: join(root, 'mesa.json') }), /reposit/)
  assert.ok(!existsSync(inside))
})

test('falha de leitura preserva a projeção anterior', async t => {
  const { root, source } = fixture()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const out = join(root, 'mesa.json'), mirror = join(root, 'espelho.git')
  await project({ remote: source, mirror, out })
  assert.equal(await savedRemote(mirror), source)
  const before = readFileSync(out, 'utf8')
  await assert.rejects(() => project({ remote: join(root, 'nao-existe'), mirror, out }))
  assert.equal(readFileSync(out, 'utf8'), before)
  // Without an address, the saved one is used.
  assert.equal(await savedRemote(mirror), source)
  await project({ mirror, out })
  assert.notEqual(readFileSync(out, 'utf8'), before)
  await assert.rejects(() => project({ mirror: join(root, 'vazio.git'), out }), /--remote/)
})
