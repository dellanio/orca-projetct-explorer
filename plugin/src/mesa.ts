// The work board projection: what scripts/mesa-projection.mjs writes. Everything here is
// validated again on the way in; a field the queue does not record stays absent.
export type MesaStatus = 'pending' | 'in-progress' | 'waiting' | 'done' | 'failed'
export type MesaTask = {
  id: string
  title: string
  status: MesaStatus
  waitReason?: string
  assignee?: string
  executor?: string
  environment?: 'Local' | 'Nuvem'
  machine?: string
  blockers: string[]
  questions: string[]
  pr?: string
}
export type MesaProject = { id: string; repo: string; omitted: number; tasks: MesaTask[] }
export type Mesa = { queue_sha: string; generated_at: string; skipped: number; projects: MesaProject[] }
export type MesaReply = { status: 'ok'; mesa: Mesa } | { status: 'missing' } | { status: 'invalid' }
/** `unset`: no queue address was ever saved, so there is nowhere to fetch from. */
export type MesaSync = { sync: 'ok' | 'unset' | 'failed'; reply: MesaReply }
export type MesaTab = 'follow' | 'backlog'

const statuses: MesaStatus[] = ['pending', 'in-progress', 'waiting', 'done', 'failed']
const object = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
const items = (value: unknown): unknown[] => Array.isArray(value) ? value : []
const string = (value: unknown, max = 300) =>
  typeof value === 'string' && value.trim() ? value.slice(0, max) : undefined
const strings = (value: unknown) => items(value).flatMap(v => string(v) ?? []).slice(0, 10)
const count = (value: unknown) => typeof value === 'number' && value > 0 ? Math.floor(value) : 0

function parseTask(value: unknown): MesaTask | undefined {
  const t = object(value)
  const id = string(t?.id, 12), title = string(t?.title, 200)
  const status = statuses.find(s => s === t?.status)
  if (!t || !id || !title || !status) return undefined
  const task: MesaTask = { id, title, status, blockers: strings(t.blockers), questions: strings(t.questions) }
  for (const key of ['waitReason', 'assignee', 'executor', 'machine'] as const) {
    const text = string(t[key], 80)
    if (text) task[key] = text
  }
  if (t.environment === 'Local' || t.environment === 'Nuvem') task.environment = t.environment
  const pr = string(t.pr)
  if (pr && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/.test(pr)) task.pr = pr
  return task
}

export function parseMesa(value: unknown): Mesa | null {
  const m = object(value)
  const sha = string(m?.queue_sha, 64), at = string(m?.generated_at, 40)
  if (!m || m.schema_version !== '1.0' || !sha || !/^[0-9a-f]{40,64}$/.test(sha) ||
    !at || Number.isNaN(Date.parse(at)) || !Array.isArray(m.projects)) return null
  const projects = m.projects.flatMap(value => {
    const p = object(value)
    const id = string(p?.id, 80), repo = string(p?.repo, 160)
    if (!p || !id || !repo) return []
    return [{ id, repo, omitted: count(p.omitted), tasks: items(p.tasks).flatMap(t => parseTask(t) ?? []) }]
  })
  return { queue_sha: sha, generated_at: at, skipped: count(m.skipped), projects }
}

export const needsMe = (task: MesaTask) =>
  task.status === 'waiting' && task.waitReason === 'needs_input' && task.questions.length > 0

export type MesaFilter = 'mine' | 'running' | 'blocked' | 'done' | 'failed'
// A wait that does not depend on the person is stalled work, so it counts as blocked.
const filters: Record<MesaFilter, (task: MesaTask) => boolean> = {
  mine: needsMe,
  running: t => t.status === 'in-progress',
  blocked: t => t.status !== 'done' && (t.blockers.length > 0 || t.status === 'waiting' && !needsMe(t)),
  done: t => t.status === 'done',
  failed: t => t.status === 'failed'
}
/** A task passes when it is in any of the chosen states; choosing none shows everything. */
export const matches = (task: MesaTask, chosen: MesaFilter[]) => !chosen.length || chosen.some(f => filters[f](task))
export const countTasks = (projects: MesaProject[], filter: MesaFilter) =>
  projects.reduce((sum, p) => sum + p.tasks.filter(filters[filter]).length, 0)
export const tabTasks = (project: MesaProject, tab: MesaTab, chosen: MesaFilter[]) =>
  project.tasks.filter(t => (t.status === 'pending') === (tab === 'backlog') && matches(t, chosen))

// Orca has no multi-line clamp, so lines are estimated from the width of a narrow sidebar.
export function clampLines(texts: string[], lines = 3, width = 36) {
  const shown: string[] = []
  let left = lines
  for (const text of texts) {
    if (left <= 0) return { shown, clipped: true }
    if (Math.ceil(text.length / width) > left)
      return { shown: [...shown, text.slice(0, left * width - 1).trimEnd() + '…'], clipped: true }
    shown.push(text)
    left -= Math.ceil(text.length / width)
  }
  return { shown, clipped: false }
}

export function ageText(generatedAt: string, now: number) {
  const hours = Math.max(0, Math.floor((now - Date.parse(generatedAt)) / 3600000))
  return 'há ' + (hours < 24 ? hours + 'h' : Math.floor(hours / 24) + 'd')
}
// Nothing runs on a schedule: opening the board fetches past the first limit, and the
// warning appears past the second, when fetching was not possible.
export const needsFetch = (generatedAt: string, now: number) => now - Date.parse(generatedAt) > 5 * 60000
export const isStale = (generatedAt: string, now: number) => now - Date.parse(generatedAt) > 60 * 60000

const waitLabels: Record<string, string> = {
  needs_input: 'aguarda resposta', quota_exhausted: 'cota esgotada', paused: 'pausada', auth_expired: 'autenticação expirada'
}
export function statusText(task: MesaTask) {
  if (needsMe(task)) return 'Aguarda sua resposta'
  if (task.status === 'waiting') return 'Em espera' + (task.waitReason ? ' · ' + (waitLabels[task.waitReason] ?? task.waitReason) : '')
  return { pending: 'Na fila', 'in-progress': 'Em execução', done: 'Concluída', failed: 'Falhou' }[task.status]
}
