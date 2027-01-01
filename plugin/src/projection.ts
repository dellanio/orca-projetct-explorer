// Read-only local projection of the work queue, shared by the worker and scripts/mesa-projection.mjs.
// The queue is only ever read: a private bare mirror gets `fetch` and answers `show`.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, dirname, resolve } from 'node:path'

const branch = 'orchestrator/queue'
// The queue repository is private: its address is kept in the mirror, never in this file.
const remoteKey = 'mesa.remote'
const statuses = ['pending', 'in-progress', 'waiting', 'done', 'failed']
const environments: Record<string, string> = { local_host: 'Local', headless_cloud: 'Nuvem', browser_notebook: 'Nuvem' }
const doneLimit = 50

export function paths() {
  const out = process.env.PROJECT_EXPLORER_MESA_FILE || join(homedir(), '.orca-project-explorer', 'mesa.json')
  return { out, mirror: join(dirname(out), 'mesa-mirror.git') }
}

function insideRepository(path: string) {
  for (let dir = resolve(path); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) return true
    if (dirname(dir) === dir) return false
  }
}

function git(args: string[], interactive = false): Promise<string> {
  // In the background nobody can answer a login prompt, so fail instead of waiting.
  const env = interactive ? process.env : { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }
  return new Promise((done, fail) => execFile('git', args,
    { encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024, env, timeout: interactive ? 0 : 60000 },
    (error, stdout) => error ? fail(error) : done(stdout)))
}

const clean = (value: unknown, max = 300) => typeof value === 'string' && value.trim()
  ? value.trim().replace(/\s+/g, ' ').slice(0, max) : undefined
const list = (values: unknown) => {
  const found = (Array.isArray(values) ? values : []).map(v => clean(v)).filter(Boolean).slice(0, 10)
  return found.length ? found : undefined
}
function scalar(head: string, key: string): string | undefined {
  const raw = head.match(new RegExp('^' + key + ':[ \\t]*(.*)$', 'm'))?.[1].trim()
  if (!raw) return undefined
  if (raw.startsWith('"')) try { return JSON.parse(raw) } catch { return raw.slice(1, -1) }
  return raw.replace(/^'(.*)'$/, '$1')
}

type Task = { id: string; status: string }
function parseTask(text: string, status: string): Task | undefined {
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
      : list((Array.isArray(run.blockers) ? run.blockers : []).filter((b: any) => b?.resolved === false).map((b: any) => b.reason)),
    questions: asking ? list(run.questions) : undefined,
    pr: pr ? run.pr_url : undefined
  }))
}

/** Runs at most six Git processes at a time, keeping the order of `values`. */
async function each<T, R>(values: T[], run: (value: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  let next = 0
  await Promise.all(Array.from({ length: Math.min(6, values.length) }, async () => {
    while (next < values.length) { const i = next++; results[i] = await run(values[i]) }
  }))
  return results
}

/** The address saved by the last successful run with `remote`, if any. */
export async function savedRemote(mirror = paths().mirror) {
  if (!existsSync(join(mirror, 'HEAD'))) return undefined
  try { return (await git(['--git-dir', mirror, 'config', '--get', remoteKey])).trim() || undefined } catch { return undefined }
}

export async function project({ remote, mirror = paths().mirror, out = paths().out, interactive = false }:
  { remote?: string; mirror?: string; out?: string; interactive?: boolean }) {
  for (const path of [mirror, out])
    if (insideRepository(path)) throw new Error('Escolha um caminho fora de qualquer repositório.')
  const source = remote ?? await savedRemote(mirror)
  if (!source) throw new Error('Informe o repositório da fila com --remote ou MESA_QUEUE_REMOTE.')
  if (!existsSync(join(mirror, 'HEAD'))) await git(['init', '--quiet', '--bare', mirror])
  const at = (...args: string[]) => git(['--git-dir', mirror, ...args])
  await git(['--git-dir', mirror, 'fetch', '--quiet', '--no-tags', '--', source, branch], interactive)
  const sha = (await at('show', '--no-patch', '--format=%H', 'FETCH_HEAD')).trim()
  const read = async (path: string) => (await at('show', sha + ':' + path)).replace(/\r\n/g, '\n')
  // `show <rev>:<folder>` prints a header, a blank line and one entry per line.
  const entries = async (path: string) => {
    try { return (await read(path)).split('\n').slice(2).filter(Boolean) } catch { return [] }
  }
  let skipped = 0
  const projects = []
  for (const file of await entries('projects')) {
    if (!file.endsWith('.yaml') || file.startsWith('_')) continue
    const yaml = await read('projects/' + file)
    const id = clean(scalar(yaml, 'project'), 80), repo = scalar(yaml, 'repo')
    if (!id || id !== file.slice(0, -5) || !/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) continue
    const folders = await each(statuses, async status => (await entries('tasks/' + id + '/' + status))
      .filter(name => name.endsWith('.md')).map(name => ({ status, name })))
    const parsed = await each(folders.flat(), async ({ status, name }) => {
      try { return parseTask(await read('tasks/' + id + '/' + status + '/' + name), status) } catch { return undefined }
    })
    const tasks = parsed.filter((t): t is Task => !!t).sort((a, b) => a.id.localeCompare(b.id))
    skipped += parsed.length - tasks.length
    const old = new Set(tasks.filter(t => t.status === 'done').slice(0, -doneLimit))
    projects.push({ id, repo, tasks: tasks.filter(t => !old.has(t)), ...(old.size ? { omitted: old.size } : {}) })
  }
  const mesa = { schema_version: '1.0', queue_sha: sha, generated_at: new Date().toISOString(), skipped, projects }
  await mkdir(dirname(out), { recursive: true })
  const draft = out + '.' + process.pid + '.tmp'
  await writeFile(draft, JSON.stringify(mesa), { mode: 0o600 })
  await rename(draft, out)
  // Saved for the panel's button. An address carrying a password is used once and not kept.
  if (remote && !/^\w+:\/\/[^/@]*:[^/@]*@/.test(remote)) await at('config', remoteKey, remote)
  return mesa
}
