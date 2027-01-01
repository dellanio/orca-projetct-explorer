import type { OrcaWorkerApi } from 'orca/worker'
import { category, type Front, type Project, type State } from './model'
import type { Focus, Snapshot } from './protocol'
import { readFile, stat } from 'node:fs/promises'
import { parseMesa, type MesaReply, type MesaSync } from './mesa'
import { paths, project, savedRemote } from './projection'

const agentState: Record<string, State> = { waiting:'waiting', blocked:'waiting', working:'working', done:'done' }
const frontState: Record<string, State> = { permission:'waiting', working:'working', done:'done' }

function environment(host?: string | null) {
  // A generic ssh: or runtime: ID does not identify what infrastructure is behind it.
  if (host === 'local') return 'Local'
  if (host?.startsWith('cloud:')) return 'Cloud'
  if (host?.startsWith('vps:')) return 'VPS'
  return undefined
}

async function catalog(orca: OrcaWorkerApi, signal: AbortSignal): Promise<Snapshot> {
  const warnings = new Set<string>()
  const projects = new Map<string, Project>()
  const [repoResult, workspaceResult] = await Promise.allSettled([
    orca.host.call('project.list', {}, {signal}),
    orca.host.call('workspace.list', {includeStatus:true}, {signal})
  ])
  const repos = repoResult.status === 'fulfilled' ? repoResult.value : undefined
  const spaces = workspaceResult.status === 'fulfilled' ? workspaceResult.value : undefined
  if (!repos || repos.truncated) warnings.add('Lista de projetos incompleta.')
  if (!spaces || spaces.truncated || spaces.statusTruncated) warnings.add('Workspaces ou estados incompletos.')

  for (const p of repos?.projects ?? []) {
    const name = p.name?.trim() || 'Projeto sem nome'
    projects.set(p.id, {id:p.id, name, rows:[], category:category(name,p.path), partial:!spaces || spaces.truncated})
  }

  const jobs = (spaces?.workspaces ?? []).map(space => {
    // Never merge by display name alone. Two machines can have the same repo name.
    const id = space.projectId || 'workspace:' + space.id
    const name = space.project?.trim() || space.name?.trim() || 'Projeto sem nome'
    if (!projects.has(id)) projects.set(id, {id, name, category:category(name,space.path), rows:[], partial:false})
    const project = projects.get(id)!
    return async () => {
      if (signal.aborted) return
      const place = environment(space.hostId)
      const base = { workspace:space.id, workspaceName:space.name, ...(place ? {environment:place} : {}) }
      let unavailable = false
      try {
        const { agents } = await orca.host.call('agents.list', {workspaceId:space.id}, {signal})
        if (agents.length) {
          const rows: Front[] = agents.map((a,i) => ({
            ...base,
            id: JSON.stringify([space.id,a.sessionId || a.terminalId || i]),
            title: a.title?.trim() || a.task?.title?.trim() || [space.name, a.agent || 'Conversa', i+1].join(' · '),
            ...(a.terminalId ? {terminal:a.terminalId} : {}),
            state:agentState[a.state] ?? 'unknown',
            at:a.stateStartedAt || 0
          }))
          project.rows.push(...rows)
          return
        }
      } catch {
        unavailable = project.partial = true
        warnings.add('Algumas conversas estão indisponíveis.')
      }
      const state = frontState[space.status?.state ?? ''] ?? (unavailable ? 'unknown' : 'empty')
      project.rows.push({...base, id:JSON.stringify([space.id]), title:space.name || 'Workspace',
        state, at:space.status?.lastActivityAt ?? 0})
    }
  })
  // A fixed queue avoids hundreds of simultaneous host calls on large installations.
  let next = 0
  await Promise.all(Array.from({length:Math.min(6,jobs.length)}, async () => {
    while (!signal.aborted && next < jobs.length) await jobs[next++]()
  }))
  for (const p of projects.values()) p.rows.sort((a,b)=>a.workspace.localeCompare(b.workspace))
  return {projects:Array.from(projects.values()), warnings:[...warnings]}
}

// The last local reading of the queue. Only `syncMesa` renews it.
async function mesa(): Promise<MesaReply> {
  const file = paths().out
  try {
    if ((await stat(file)).size > 2 * 1024 * 1024) return {status:'invalid'}
    const parsed = parseMesa(JSON.parse(await readFile(file, 'utf8')))
    return parsed ? {status:'ok', mesa:parsed} : {status:'invalid'}
  } catch (error) {
    return {status:(error as {code?:string}).code === 'ENOENT' ? 'missing' : 'invalid'}
  }
}

let syncing: Promise<MesaSync> | undefined
// One fetch at a time, shared by every open panel. A failure keeps the last good file.
function syncMesa(): Promise<MesaSync> {
  const run = async (): Promise<MesaSync> => {
    let sync: MesaSync['sync'] = 'unset'
    if (await savedRemote()) try { await project({}); sync = 'ok' } catch { sync = 'failed' }
    return {sync, reply:await mesa()}
  }
  return syncing ??= run().finally(() => { syncing = undefined })
}

export default function activate(orca: OrcaWorkerApi) {
  orca.panels.handle('mesa', mesa)
  orca.panels.handle('mesaSync', syncMesa)
  orca.panels.handle('catalog', (_, {signal}) => catalog(orca,signal))
  orca.panels.handle('focus', async ({workspace,terminal}, {signal}): Promise<Focus> => {
    if (terminal) {
      const {focused} = await orca.host.call('terminal.focus',{terminalId:terminal},{signal})
      return {result:focused ? 'terminal' : 'missed'}
    }
    const {opened} = await orca.host.call('workspace.open',{workspaceId:workspace},{signal})
    return {result:opened ? 'workspace' : 'missed'}
  })
}
