import { atom, read, set, env, Box, Button, Collapsible, Image, List, ListItem, Text, type IconName, type OrcaNode, type Tone } from 'orca'

// The panel holds two sections that share its height. A section is maximized when it is the
// only one open, so the focus button needs no state of its own.
const sections = {
  local: { title: 'Workspaces Locais', open: atom('localOpen', true, { persist: 'plugin' }) },
  mesa: { title: 'Mesa de Trabalho', open: atom('mesaOpen', false, { persist: 'plugin' }) }
}
export type Section = keyof typeof sections
const other = (id: Section): Section => id === 'local' ? 'mesa' : 'local'
const listeners: Partial<Record<Section, () => unknown>> = {}

export const isOpen = (id: Section) => read(sections[id].open)
export const isMaximized = (id: Section) => isOpen(id) && !isOpen(other(id))
export const onSectionOpen = (id: Section, run: () => unknown) => { listeners[id] = run }

export function showSection(id: Section, yes: boolean) {
  const before = isOpen(id)
  set(sections[id].open, yes)
  if (yes && !before) return listeners[id]?.()
}

function toggleFocus(id: Section) {
  const restore = isMaximized(id)
  const shown = showSection(id, true)
  return restore ? showSection(other(id), true) : (showSection(other(id), false), shown)
}

/** `summary` shows only while the section is minimized; `actions` only while it is open. */
export function sectionHeader(id: Section, summary: OrcaNode, actions: OrcaNode = null) {
  const { title } = sections[id]
  const open = isOpen(id)
  const maximized = isMaximized(id)
  return <Box direction="row" align="start" justify="between" gap="xs" shrink={false}>
    <Box direction="row" wrap grow gap="xs">
      <Collapsible title={title} open={open} onChange={yes => showSection(id, yes)} />
      {open ? null : summary}
    </Box>
    {/* As tall as the title, which an open Collapsible pads below. */}
    <Box direction="row" gap="xs" height={36} shrink={false}>
      {open ? actions : null}
      <Button key={'focus:' + id} size="xs" variant="ghost" onPress={() => toggleFocus(id)}
        tooltip={maximized ? 'Restaurar as duas seções' : 'Maximizar ' + title}>{maximized ? '⤡' : '⤢'}</Button>
    </Box>
  </Box>
}

export const mark = (name: string, alt = '') => <Box width={16} height={16} shrink={false}>
  <Image size="full" src={'assets/' + name + '-' + env.theme.colorScheme + '.png'} alt={alt} />
</Box>

export const tag = (text: string, tone?: Tone, lead: OrcaNode = null) =>
  <Box direction="row" gap="xs" paddingX="sm" radius="full" border={tone ?? true} background={tone ?? 'none'} shrink={false} maxWidth="100%">
    {lead}<Text size="xs" weight={tone ? 'medium' : 'regular'} muted={!tone} tone={tone} truncate>{text}</Text>
  </Box>

/** The one filter pill both sections use; `compact` drops the check mark of the active one. */
export function filterPill({ id, list, label, count, active, tone, icon, lead, compact, onPress }: {
  id: string; list: string; label: string; count?: number; active: boolean
  tone?: Tone; icon?: IconName; lead?: OrcaNode; compact?: boolean; onPress: () => void
}) {
  return <Box key={'pill:' + id} border={active ? 'accent' : true} radius="md">
    <List label={list}><ListItem key={id} icon={active || lead ? undefined : icon} current={active} onPress={onPress}>
      <Box direction="row" justify="between" gap="xs">
        <Box direction="row" gap="xs">{active && !compact ? mark('active') : lead}
          <Text size="xs" weight={active ? 'semibold' : 'medium'} tone={tone}>{label}</Text>
        </Box>
        {count === undefined ? null : <Box shrink={false}><Text size="xs" weight="semibold" tone={tone}>{count}</Text></Box>}
      </Box>
    </ListItem></List>
  </Box>
}
