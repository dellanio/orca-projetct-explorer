export const categories = ['Games', 'Sistemas', 'Sites', 'Ferramentas', 'Automações', 'A classificar'] as const
export type Category = typeof categories[number]
export type State = 'waiting' | 'working' | 'done' | 'empty' | 'unknown'
export type Front = {
  id: string
  title: string
  workspace: string
  workspaceName?: string
  terminal?: string
  state: State
  at: number
  environment?: string
  failed?: boolean
}
export type Project = {
  id: string
  name: string
  category: Category
  partial: boolean
  rows: Front[]
}
export type Preferences = {
  favorites: string[]
  expanded: string[]
  categories: Record<string, Category>
}
export const labels = {
  waiting: 'Precisa de você', working: 'Trabalhando', done: 'Turno terminado',
  empty: 'Sem sessão', unknown: 'Estado indisponível'
}

export function normalize(text: string) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

const rules: [Category, RegExp][] = [
  ['Games', /\b(games?|jogos?|sprites?|godot|unity)\b/],
  ['Sites', /\.(com|net|org|dev|app|io|br)(?:\b|$)|\b(site[s]?|landing|blog|website|portfolio)\b/],
  ['Automações', /\b(automacao|automacoes|automation|bot[s]?|workflow|n8n)\b/],
  ['Ferramentas', /\b(ferramentas?|tools?|cli|plugin|sdk|explorer|util)\b/],
  ['Sistemas', /\b(sistemas?|erp|crm|api|painel|dashboard|app)\b/]
]

export function category(name: string, path = ''): Category {
  for (const field of [name, path]) {
    const text = normalize(field).replace(/_/g, '-')
    const hit = rules.find(([, pattern]) => pattern.test(text))
    if (hit) return hit[0]
  }
  return 'A classificar'
}

export function toggle(values: string[], id: string) {
  return values.includes(id) ? values.filter(x => x !== id) : [...values, id]
}

export type WorkspaceGroup = { id:string; name:string; rows:Front[]; pending:number }
export type VisibleProject = Project & {
  pending: number; favorite: boolean; total: number
  workspaceCount: number; groups: WorkspaceGroup[]
}
export function projectView(data: Project[], prefs: Preferences, query: string, filter: string, onlyStars: boolean) {
  const counts = { waiting: 0, working: 0, done: 0, favorites: 0, failed: 0 }
  const projects: VisibleProject[] = []
  const terms = normalize(query).split(/\s+/)
  for (const project of data) {
    const favorite = prefs.favorites.includes(project.id)
    if (favorite) counts.favorites++
    const override = prefs.categories[project.id]
    const cat = categories.includes(override) ? override : project.category
    let pending = 0
    const base = normalize(cat + ' ' + project.name)
    const matchesProject = terms.every(t => base.includes(t))
    // Plan the hierarchy on the whole project, even when only one session matches.
    const unique = Array.from(new Map(project.rows.map(r=>[r.id,r])).values())
    const workspaces = new Map<string,WorkspaceGroup>()
    for (const row of unique) {
      if (!workspaces.has(row.workspace)) workspaces.set(row.workspace,{
        id:row.workspace, name:row.workspaceName || 'Workspace', rows:[], pending:0
      })
      if (row.state==='waiting') workspaces.get(row.workspace)!.pending++
    }
    const rows = unique.filter(row => {
      if (row.state === 'waiting') pending++
      if (row.failed) counts.failed++
      if (row.state === 'waiting' || row.state === 'working' || row.state === 'done') counts[row.state]++
      if (filter !== 'all' && !(filter === 'failed' ? row.failed : row.state === filter)) return false
      if (matchesProject) return true
      const text = normalize([base, row.title, row.workspaceName, row.environment].join(' '))
      return terms.every(t => text.includes(t))
    })
    if (onlyStars && !favorite) continue
    if (!rows.length && !(filter === 'all' && matchesProject && !project.rows.length)) continue
    for (const row of rows) workspaces.get(row.workspace)!.rows.push(row)
    const groups=Array.from(workspaces.values()).filter(g=>g.rows.length)
    const total = unique.filter(r => r.state !== 'empty' && r.state !== 'unknown').length
    projects.push({ ...project, category: cat, rows, favorite, pending, total, groups, workspaceCount:workspaces.size })
  }
  projects.sort((a,b) => Number(b.favorite) - Number(a.favorite) || b.pending - a.pending || a.name.localeCompare(b.name, 'pt-BR'))
  return { projects, counts }
}
export function activity(projects: VisibleProject[]) {
  const order = {waiting: 0, working: 1, done: 2, unknown: 3, empty: 4}
  return projects.flatMap(project => project.rows.map(row => ({ project, row })))
    .sort((a,b) => order[a.row.state] - order[b.row.state] || b.row.at - a.row.at)
}
