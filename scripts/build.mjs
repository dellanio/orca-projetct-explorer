import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import ts from 'typescript'

const names = ['game-lanterna','brisa-game','game-ponte-azul','sprites-brisa','game-orbita','app-caderno','app-farol','site-vento','cli-colmeia','tool-inicio','bot-correio','tool-ninho','ideias','estudos']
const read = path => readFileSync(path, 'utf8')
const model = ts.transpile(read('plugin/src/model.ts'), {module:ts.ModuleKind.ESNext, target:ts.ScriptTarget.ES2022})
const html = read('preview-src/index.html')
  .replace('/* CSS */', () => read('preview-src/panel.css'))
  .replace('/* MODEL */', () => model)
  .replace('/* NAMES */', () => JSON.stringify(names).replaceAll('<', '\\u003c'))
  .replace('/* APP */', () => read('preview-src/panel.js'))
mkdirSync('preview', {recursive:true})
writeFileSync('preview/project-explorer.html', html)
console.log(names.length, 'nomes de projetos. Conversas e estados de demonstração.')
