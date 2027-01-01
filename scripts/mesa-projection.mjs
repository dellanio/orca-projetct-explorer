// Reads the work queue by hand. The first run with --remote also tells the panel where to fetch from.
import { paths, project } from '../plugin/src/projection.ts'

const options = { ...paths(), remote: process.env.MESA_QUEUE_REMOTE, interactive: true }
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i].replace(/^--/, '')
  if (!['remote', 'mirror', 'out'].includes(key) || !process.argv[i + 1])
    throw new Error('Use: --remote <url> --mirror <pasta> --out <arquivo>')
  options[key] = process.argv[i + 1]
}
const mesa = await project(options)
console.log(`Fila ${mesa.queue_sha.slice(0, 7)}: ${mesa.projects.length} projetos, ${mesa.skipped} arquivos ignorados. Arquivo: ${options.out}`)
