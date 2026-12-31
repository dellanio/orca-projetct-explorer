// Read-only local projection of the work queue, run by hand outside the plugin.
// Git use is limited to a private bare mirror: `fetch` and `show`, nothing is ever written back.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const branch = 'orchestrator/queue'
const home = join(homedir(), '.orca-project-explorer')
export const defaults = {
  // The queue repository is private: its address comes from the caller, never from this file.
  remote: process.env.MESA_QUEUE_REMOTE,
  mirror: join(home, 'mesa-mirror.git'),
  out: join(home, 'mesa.json')
}
const statuses = ['pending', 'in-progress', 'waiting', 'done', 'failed']
const environments = { local_host: 'Local', headless_cloud: 'Nuvem', browser_notebook: 'Nuvem' }
const doneLimit = 50

function insideRepository(path) {
  for (let dir = resolve(path); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) return true
    if (dirname(dir) === dir) return false
  }
}

const clean = (value, max = 300) => typeof value === 'string' && value.trim()
  ? value.trim().replace(/\s+/g, ' ').slice(0, max) : undefined
const list = values => {
  const found = (Array.isArray(values) ? values : []).map(v => clean(v)).filter(Boolean).slice(0, 10)
  return found.length ? found : undefined
}
function scalar(head, key) {
  const raw = head.match(new RegExp('^' + key + ':[ \\t]*(.*)$', 'm'))?.[1].trim()
  if (!raw) return undefined
  if (raw.startsWith('"')) try { return JSON.parse(raw) } catch { return raw.slice(1, -1) }
  return raw.replace(/^'(.*)'$/, '$1')
}

function parseTask(text, status) {
  const source = text.replace(/\r\n/g, '\n')
  const head = source.match(/^---\n([^]*?)\n---/)?.[1]
  const block = source.match(/ORCHESTRATOR:EXECUTION:START -->[^]*?```json\n([^]*?)\n```/)?.[1]
  if (!head) return undefined
  const run = block ? JSON.parse(block) : {}
  const id = clean(scalar(head, 'id'), 12), title = clean(scalar(head, 'title'), 200)
  if (!id || !title) return undefined
  const asking = status === 'waiting' && run.wait_reason === 'needs_input'
  const pr = typeof run.pr_url === 'string' && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/.test(run.pr_url)
  // Undefined keys disappear in JSON: what the queue does not record stays absent.
  return JSON.parse(JSON.stringify({
    id, title, status,
    waitReason: status === 'waiting' ? clean(run.wait_reason, 40) : undefined,
    assignee: clean(run.assignee ?? scalar(head, 'assignee'), 80),
    executor: clean(run.provider, 40),
    environment: environments[run.execution_channel],
    machine: clean(run.execution_host, 80),
    blockers: status === 'done' ? undefined
      : list((Array.isArray(run.blockers) ? run.blockers : []).filter(b => b?.resolved === false).map(b => b.reason)),
    questions: asking ? list(run.questions) : undefined,
    pr: pr ? run.pr_url : undefined
  }))
}

export function project({ remote, mirror, out } = defaults) {
  if (!remote) throw new Error('Informe o repositório da fila com --remote ou MESA_QUEUE_REMOTE.')
  for (const path of [mirror, out])
    if (insideRepository(path)) throw new Error('Escolha um caminho fora de qualquer repositório.')
  const git = (...args) => execFileSync('git', args, {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, maxBuffer: 16 * 1024 * 1024
  })
  if (!existsSync(join(mirror, 'HEAD'))) git('init', '--quiet', '--bare', mirror)
  const at = (...args) => git('--git-dir', mirror, ...args)
  at('fetch', '--quiet', '--no-tags', remote, branch)
  const sha = at('show', '--no-patch', '--format=%H', 'FETCH_HEAD').trim()
  // `show <rev>:<folder>` prints a header, a blank line and one entry per line.
  const entries = path => {
    try { return at('show', sha + ':' + path).split('\n').slice(2).filter(Boolean) } catch { return [] }
  }
  const read = path => at('show', sha + ':' + path)
  let skipped = 0
  const projects = []
  for (const file of entries('projects')) {
    if (!file.endsWith('.yaml') || file.startsWith('_')) continue
    const yaml = read('projects/' + file).replace(/\r\n/g, '\n')
    const id = clean(scalar(yaml, 'project'), 80), repo = scalar(yaml, 'repo')
    if (!id || id !== file.slice(0, -5) || !/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) continue
    const tasks = []
    for (const status of statuses) for (const name of entries('tasks/' + id + '/' + status)) {
      if (!name.endsWith('.md')) continue
      let task
      try { task = parseTask(read('tasks/' + id + '/' + status + '/' + name), status) } catch {}
      if (task) tasks.push(task)
      else skipped++
    }
    tasks.sort((a, b) => a.id.localeCompare(b.id))
    const old = new Set(tasks.filter(t => t.status === 'done').slice(0, -doneLimit))
    projects.push({ id, repo, tasks: tasks.filter(t => !old.has(t)), ...(old.size ? { omitted: old.size } : {}) })
  }
  const mesa = { schema_version: '1.0', queue_sha: sha, generated_at: new Date().toISOString(), skipped, projects }
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out + '.tmp', JSON.stringify(mesa), { mode: 0o600 })
  renameSync(out + '.tmp', out)
  return mesa
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const options = { ...defaults }
  for (let i = 2; i < process.argv.length; i += 2) {
    const key = process.argv[i].replace(/^--/, '')
    if (!(key in options) || !process.argv[i + 1]) throw new Error('Use: --remote <url> --mirror <pasta> --out <arquivo>')
    options[key] = process.argv[i + 1]
  }
  const mesa = project(options)
  console.log(`Fila ${mesa.queue_sha.slice(0, 7)}: ${mesa.projects.length} projetos, ${mesa.skipped} arquivos ignorados. Arquivo: ${options.out}`)
}
