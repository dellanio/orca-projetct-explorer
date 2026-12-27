import type { Project } from './model'

export type Snapshot = { projects: Project[]; warnings: string[] }
export type Target = { workspace: string; terminal?: string }
export type Focus = { result: 'terminal' | 'workspace' | 'missed' }

declare module 'orca' {
  interface PluginRequests {
    catalog: { output: Snapshot }
    focus: { input: Target; output: Focus }
  }
}
