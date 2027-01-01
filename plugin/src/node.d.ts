// The few Node APIs used by the trusted worker and its tests; Orca's typings do not include Node's.
declare module 'node:fs/promises' {
  export function readFile(path: string, encoding: 'utf8'): Promise<string>
  export function writeFile(path: string, data: string, options?: { mode?: number }): Promise<void>
  export function rename(from: string, to: string): Promise<void>
  export function mkdir(path: string, options?: { recursive?: boolean }): Promise<unknown>
  export function stat(path: string): Promise<{ size: number }>
}
declare module 'node:child_process' {
  export function execFile(file: string, args: string[], options: {
    encoding: 'utf8'; windowsHide?: boolean; maxBuffer?: number; timeout?: number; env?: Record<string, string | undefined>
  }, done: (error: Error | null, stdout: string) => void): unknown
}
declare module 'node:fs' {
  export function existsSync(path: string): boolean
  export function writeFileSync(path: string, data: string): void
  export function mkdtempSync(prefix: string): string
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void
}
declare module 'node:os' {
  export function homedir(): string
  export function tmpdir(): string
}
declare module 'node:path' {
  export function dirname(path: string): string
  export function resolve(path: string): string
  export function join(...parts: string[]): string
}
declare const process: { pid: number; env: Record<string, string | undefined> }
