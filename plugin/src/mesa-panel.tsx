import {
  atom, read, set, update, plugin, type PanelContext,
  Box, Text, Badge, Link, Button, IconButton, Checkbox, Collapsible, Tabs, Tab, Spinner, EmptyState, Separator
} from 'orca'
import { isStale, needsMe, statusText, tabTasks, type Mesa, type MesaProject, type MesaTab, type MesaTask } from './mesa'

const opened = atom('mesaOpen', false, { persist: 'plugin' })
const data = atom<Mesa | null>(null)
const problem = atom<'' | 'missing' | 'error'>('')
const busy = atom(false)
const onlyMine = atom(false)
const openProjects = atom<Record<string, boolean>>({})
const tabs = atom<Record<string, MesaTab>>({})
const limits = atom<Record<string, number>>({})
let load = async () => {}

export function setupMesa(ctx: PanelContext) {
  load = async () => {
    if (read(busy)) return
    set(busy, true)
    try {
      const reply = await plugin.request('mesa', undefined, { signal: ctx.signal, timeoutMs: 30000 })
      if (ctx.signal.aborted) return
      if (reply.status === 'ok') { set(data, reply.mesa); set(problem, '') }
      // The last good reading stays on screen, marked as outdated.
      else set(problem, reply.status === 'missing' ? 'missing' : 'error')
    } catch {
      if (!ctx.signal.aborted) set(problem, 'error')
    } finally {
      if (!ctx.signal.aborted) set(busy, false)
    }
  }
  if (read(opened)) void load()
}

const generate = 'Gere o arquivo com o script scripts/mesa-projection.mjs.'

function card(task: MesaTask) {
  return <Box key={'mesa-task:' + task.id} gap="xs" paddingX="xs" shrink={false}>
    <Text size="sm" weight="medium">{task.id + ' · ' + task.title}</Text>
    <Box direction="row" gap="xs" wrap>
      <Badge tone={needsMe(task) ? 'warning' : task.status === 'failed' ? 'danger' : task.status === 'done' ? 'success' : 'neutral'}>
        {statusText(task)}</Badge>
      {task.pr ? <Link href={task.pr}>Abrir PR</Link> : null}
    </Box>
    <Text size="xs" muted>{'Responsável: ' + (task.assignee ?? 'não informado') + (task.executor ? ' · Executor: ' + task.executor : '')}</Text>
    <Text size="xs" muted>{'Ambiente: ' + ([task.environment, task.machine].filter(Boolean).join(' · ') || 'não informado')}</Text>
    {task.blockers.map((reason, i) => <Text key={'block:' + i} size="xs" tone="danger">{'Bloqueio: ' + reason}</Text>)}
    {needsMe(task) ? task.questions.map((q, i) => <Text key={'question:' + i} size="xs" tone="warning">{'Pergunta: ' + q}</Text>) : null}
    <Separator />
  </Box>
}

function projectBlock(project: MesaProject) {
  const mine = read(onlyMine)
  const open = !!read(openProjects)[project.id]
  const tab = read(tabs)[project.id] ?? 'follow'
  const pending = project.tasks.filter(needsMe).length
  const content = () => {
    const rows = tabTasks(project, tab, mine)
    const limit = read(limits)[project.id] ?? 15
    return <Box gap="xs">
      {rows.length ? rows.slice(0, limit).map(card) : <Text size="xs" muted>Nenhuma tarefa nesta aba.</Text>}
      {rows.length > limit ? <Button size="xs" variant="ghost"
        onPress={() => update(limits, all => ({ ...all, [project.id]: limit + 15 }))}>Mostrar mais</Button> : null}
      {tab === 'follow' && project.omitted && !mine ?
        <Text size="xs" muted>{project.omitted + ' concluídas antigas fora da leitura.'}</Text> : null}
    </Box>
  }
  return <Collapsible key={'mesa-project:' + project.id} title={project.id}
    description={project.repo + (pending ? ' · ' + pending + ' precisa de mim' : '')} open={open}
    onChange={yes => update(openProjects, all => ({ ...all, [project.id]: yes }))}>
    {open ? <Tabs label={'Tarefas de ' + project.id} value={tab}
      onChange={value => update(tabs, all => ({ ...all, [project.id]: value as MesaTab }))}>
      <Tab value="follow" label="Acompanhamento">{tab === 'follow' ? content() : null}</Tab>
      <Tab value="backlog" label="Backlog">{tab === 'backlog' ? content() : null}</Tab>
    </Tabs> : null}
  </Collapsible>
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
  const mine = read(onlyMine)
  const projects = mine ? mesa.projects.filter(p => p.tasks.some(needsMe)) : mesa.projects
  return <Box gap="xs">
    {issue || isStale(mesa.generated_at, Date.now()) ?
      <Text size="xs" tone="warning">{'Desatualizado: ' + (issue ? 'a última releitura falhou.' : 'a fila foi lida há mais de uma hora.')}</Text> : null}
    <Text size="xs" muted>{'Fila lida em ' + new Date(mesa.generated_at).toLocaleString('pt-BR') + ' · ' + mesa.queue_sha.slice(0, 7)}</Text>
    {mesa.skipped ? <Text size="xs" tone="warning">{mesa.skipped + ' arquivos da fila não puderam ser lidos.'}</Text> : null}
    <Checkbox label="Precisa de mim" checked={mine} onChange={value => set(onlyMine, value)} />
    {projects.length ? projects.map(projectBlock) :
      <Text size="xs" muted>{mine ? 'Nada precisa de você nesta leitura.' : 'Nenhum projeto na Mesa.'}</Text>}
  </Box>
}

export function mesaSection() {
  const open = read(opened)
  return <Box shrink={false} maxHeight="55%" scroll="y" gap="xs">
    <Separator />
    <Collapsible title="Mesa de trabalho" open={open} onChange={yes => {
      set(opened, yes)
      if (yes) return load()
    }}>
      {open ? <Box gap="xs">
        <Box direction="row" justify="end">
          <IconButton label="Reler a Mesa" tooltip="Reler a Mesa" icon="refresh" size="xs" variant="ghost"
            disabled={read(busy)} onPress={() => load()} />
        </Box>
        {body()}
      </Box> : null}
    </Collapsible>
  </Box>
}
