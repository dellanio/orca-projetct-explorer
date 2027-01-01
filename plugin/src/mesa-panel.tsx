import {
  atom, read, set, update, plugin, type PanelContext, type Tone,
  Box, Text, Code, Link, Button, IconButton, Collapsible, Tabs, Tab, Spinner, EmptyState, Separator
} from 'orca'
import {
  ageText, clampLines, countTasks, isStale, matches, needsFetch, needsMe, statusText, tabTasks,
  type Mesa, type MesaFilter, type MesaProject, type MesaReply, type MesaTab, type MesaTask
} from './mesa'
import { filterPill, isMaximized, isOpen, mark, onSectionOpen, sectionHeader, tag } from './layout'

const data = atom<Mesa | null>(null)
const problem = atom<'' | 'missing' | 'error' | 'unset' | 'failed'>('')
const busy = atom(false)
const fetching = atom(false)
const filter = atom<MesaFilter>('all')
// Expansion made under a filter is kept apart, so it never changes the unfiltered list.
const openProjects = atom<Record<string, boolean>>({})
const tabs = atom<Record<string, MesaTab>>({})
const limits = atom<Record<string, number>>({})
const fullText = atom<Record<string, boolean>>({})
let load = async (_force = false) => {}

export function setupMesa(ctx: PanelContext) {
  const show = (reply: MesaReply) => {
    if (reply.status === 'ok') { set(data, reply.mesa); set(problem, '') }
    // The last good reading stays on screen, marked as outdated.
    else set(problem, reply.status === 'missing' ? 'missing' : 'error')
  }
  // The local file draws at once; the queue itself is fetched when asked or when that reading aged.
  load = async (force = false) => {
    if (read(busy)) return
    set(busy, true)
    try {
      if (!force) {
        const reply = await plugin.request('mesa', undefined, { signal: ctx.signal, timeoutMs: 30000 })
        if (ctx.signal.aborted) return
        show(reply)
        if (reply.status === 'ok' && !needsFetch(reply.mesa.generated_at, Date.now())) return
      }
      set(fetching, true)
      const { sync, reply } = await plugin.request('mesaSync', undefined, { signal: ctx.signal, timeoutMs: 90000 })
      if (ctx.signal.aborted) return
      show(reply)
      if (reply.status === 'ok' && sync !== 'ok') set(problem, sync)
    } catch {
      if (!ctx.signal.aborted) set(problem, read(data) ? 'failed' : 'error')
    } finally {
      if (!ctx.signal.aborted) { set(busy, false); set(fetching, false) }
    }
  }
  onSectionOpen('mesa', () => load())
  // Read even while minimized: the header summarizes what needs the person.
  void load()
}

const generate = 'Rode uma vez scripts/mesa-projection.mjs com --remote e o endereço da fila.'
const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many)
const filled = (value?: string) => value && !['não informado', 'null'].includes(value.trim().toLowerCase()) ? value : undefined

function statusTone(task: MesaTask): Tone | undefined {
  if (needsMe(task)) return 'warning'
  return ({ done: 'success', failed: 'danger', 'in-progress': 'accent' } as Partial<Record<MesaTask['status'], Tone>>)[task.status]
}

function callout(id: string, tone: 'danger' | 'warning', title: string, texts: string[]) {
  const full = !!read(fullText)[id]
  const { shown, clipped } = clampLines(texts)
  const rows = full ? texts : shown
  return <Box key={id} direction="row" align="stretch" radius="sm" background={tone}>
    {/* Two nested borders make a solid 3px bar: a tone background alone is only a tint. */}
    <Box width={3} shrink={false} border={tone}><Box grow border={tone} /></Box>
    <Box grow padding="sm" gap="xs">
      <Text size="xs" weight="semibold" tone={tone}>{title}</Text>
      {rows.map((text, i) => texts.length === 1 ? <Text key={'text:' + i} size="xs" tone={tone}>{text}</Text> :
        <Box key={'text:' + i} direction="row" align="start" gap="xs">
          <Box shrink={false}><Text size="xs" tone={tone}>•</Text></Box>
          <Text size="xs" tone={tone}>{text}</Text>
        </Box>)}
      {clipped ? <Button size="xs" variant="ghost"
        onPress={() => update(fullText, all => ({ ...all, [id]: !full }))}>{full ? 'Ver menos' : 'Ver mais'}</Button> : null}
    </Box>
  </Box>
}

function card(project: MesaProject, task: MesaTask) {
  const id = project.id + '/' + task.id
  const assignee = filled(task.assignee), executor = filled(task.executor)
  const place = [task.environment, filled(task.machine)].filter(Boolean).join(' · ')
  return <Box key={'mesa-task:' + task.id} border radius="lg" background="card" padding="md" gap="sm" shrink={false}>
    <Box direction="row" justify="between" gap="sm">
      <Code>{'#' + task.id}</Code>
      {tag(statusText(task), statusTone(task))}
    </Box>
    <Text size="sm" weight="medium" muted={task.status === 'done'}>{task.title}</Text>
    {assignee || executor || place || task.pr ? <Box direction="row" wrap gap="xs">
      {assignee ? tag(assignee, undefined, mark('user', 'Responsável:')) : null}
      {executor ? tag(executor, undefined, mark('bot', 'Executor:')) : null}
      {place ? tag(place, undefined, mark(task.environment === 'Nuvem' ? 'cloud' : 'monitor', 'Ambiente:')) : null}
      {task.pr ? <Link href={task.pr}>Abrir PR</Link> : null}
    </Box> : null}
    {task.blockers.length ? callout(id + ':blockers', 'danger', '⚠ ' + plural(task.blockers.length, 'bloqueio', 'bloqueios'), task.blockers) : null}
    {needsMe(task) ? callout(id + ':questions', 'warning', plural(task.questions.length, 'pergunta', 'perguntas') + ' para você', task.questions) : null}
  </Box>
}

function projectBlock(project: MesaProject) {
  const only = read(filter)
  const key = only === 'all' ? project.id : only + ':' + project.id
  const open = read(openProjects)[key] ?? only !== 'all'
  const rows = { follow: tabTasks(project, 'follow', only), backlog: tabTasks(project, 'backlog', only) }
  // Under a filter, start on the tab that has the results.
  const tab = read(tabs)[key] ?? (only !== 'all' && !rows.follow.length && rows.backlog.length ? 'backlog' : 'follow')
  const pending = project.tasks.filter(needsMe).length
  const content = () => {
    const limit = read(limits)[project.id] ?? 15
    return <Box gap="sm">
      {rows[tab].length ? rows[tab].slice(0, limit).map(task => card(project, task)) :
        <Text size="xs" muted>{only === 'all' ? 'Nenhuma tarefa nesta aba.' : 'Nenhuma tarefa nesta aba com este filtro.'}</Text>}
      {rows[tab].length > limit ? <Button size="xs" variant="ghost"
        onPress={() => update(limits, all => ({ ...all, [project.id]: limit + 15 }))}>Mostrar mais</Button> : null}
      {tab === 'follow' && project.omitted && (only === 'all' || only === 'done') ?
        <Text size="xs" muted>{project.omitted + ' concluídas antigas fora da leitura.'}</Text> : null}
    </Box>
  }
  return <Collapsible key={'mesa-project:' + project.id} title={project.id}
    description={project.repo + (pending ? ' · ' + pending + ' precisa de mim' : '')} open={open}
    onChange={yes => update(openProjects, all => ({ ...all, [key]: yes }))}>
    {open ? <Tabs label={'Tarefas de ' + project.id} value={tab}
      onChange={value => update(tabs, all => ({ ...all, [key]: value as MesaTab }))}>
      <Tab value="follow" label={'Acompanhamento · ' + rows.follow.length}>{tab === 'follow' ? content() : null}</Tab>
      <Tab value="backlog" label={'Backlog · ' + rows.backlog.length}>{tab === 'backlog' ? content() : null}</Tab>
    </Tabs> : null}
  </Collapsible>
}

const pills: { key: MesaFilter; label: string; tone?: Tone }[] = [
  { key: 'all', label: 'Todos' }, { key: 'mine', label: 'Precisa de mim', tone: 'warning' },
  { key: 'running', label: 'Em andamento', tone: 'accent' }, { key: 'blocked', label: 'Bloqueados', tone: 'danger' },
  { key: 'done', label: 'Concluídos', tone: 'success' }, { key: 'failed', label: 'Falhas', tone: 'danger' }
]

function filterBar(mesa: Mesa) {
  const current = read(filter)
  return <Box direction="row" wrap gap="xs" shrink={false}>
    {pills.map(({ key, label, tone }) => {
      const count = countTasks(mesa, key)
      // Like "Problemas" in the local section, failures only take space when there are any.
      if (key === 'failed' && !count && current !== key) return null
      return filterPill({ id: 'mesa-filter:' + key, list: label + ' na Mesa', label, count: key === 'all' ? undefined : count, active: current === key, tone, compact: true,
        onPress: () => set(filter, current === key ? 'all' : key) })
    })}
  </Box>
}

function queueStatus(mesa: Mesa) {
  const issue = read(problem), now = Date.now()
  const reading = 'Fila lida em ' + new Date(mesa.generated_at).toLocaleString('pt-BR') + ' · ' + mesa.queue_sha
  if (read(fetching)) return <Spinner key="queue-status" label="Buscando" />
  if (!issue && !isStale(mesa.generated_at, now))
    return <IconButton key="queue-status" icon="info" size="xs" variant="ghost" label="Estado da fila" tooltip={reading} />
  const [label, reason] = issue === 'unset' ? ['Sem origem', 'O endereço da fila não está configurado. ' + generate] :
    issue === 'failed' ? ['Busca falhou', 'Não foi possível buscar a fila agora.'] :
    issue ? ['Leitura falhou', 'Não foi possível ler o arquivo local.'] : ['Fila ' + ageText(mesa.generated_at, now), 'Desatualizado.']
  return <Button key="queue-status" icon="warning" size="xs" variant="outline" tone="warning"
    tooltip={reason + ' ' + reading}>{label}</Button>
}

function body() {
  const mesa = read(data)
  const issue = read(problem)
  if (!mesa) {
    if (read(busy)) return <Spinner label="Carregando a Mesa" />
    if (issue === 'missing') return <EmptyState title="Projeção local ausente" description={generate} icon="folder" />
    if (issue) return <EmptyState title="Não foi possível ler a Mesa" description={generate} icon="error" />
    return null
  }
  const only = read(filter)
  const projects = only === 'all' ? mesa.projects : mesa.projects.filter(p => p.tasks.some(t => matches(t, only)))
  return <Box gap="xs" minHeight={0} grow>
    {filterBar(mesa)}
    {mesa.skipped ? <Text size="xs" tone="warning">{mesa.skipped + ' arquivos da fila não puderam ser lidos.'}</Text> : null}
    <Separator />
    <Box scroll="y" grow minHeight={0} gap="xs">
      {projects.length ? projects.map(projectBlock) :
        <Text size="xs" muted>{only === 'all' ? 'Nenhum projeto na Mesa.' :
          only === 'mine' ? 'Nada precisa de você nesta leitura.' : 'Nenhuma tarefa com este filtro.'}</Text>}
    </Box>
  </Box>
}

function summary(mesa: Mesa) {
  const mine = countTasks(mesa, 'mine'), blocked = countTasks(mesa, 'blocked'), running = countTasks(mesa, 'running')
  return <Box direction="row" wrap gap="xs">
    {mine ? tag(mine + ' precisa de mim', 'warning') : null}
    {blocked ? tag(plural(blocked, 'bloqueado', 'bloqueados'), 'danger') : null}
    {running ? tag(running + ' em andamento', 'accent') : null}
    {mine || blocked || running ? null : tag(plural(mesa.projects.length, 'projeto', 'projetos'))}
  </Box>
}

export function mesaSection() {
  const open = isOpen('mesa'), maximized = isMaximized('mesa')
  const mesa = read(data)
  // Side by side the board keeps at most 55%; alone it takes all the free height.
  return <Box border radius="lg" padding="xs" gap="xs" minHeight={0} grow={maximized} shrink={maximized}
    maxHeight={open && !maximized ? '55%' : undefined}>
    {sectionHeader('mesa', mesa ? summary(mesa) : null, <Box direction="row" gap="xs" shrink={false}>
      {mesa ? queueStatus(mesa) : null}
      <IconButton label="Buscar a fila agora" icon="refresh" size="xs" variant="ghost"
        disabled={read(busy)} onPress={() => load(true)} />
    </Box>)}
    {open ? body() : null}
  </Box>
}
