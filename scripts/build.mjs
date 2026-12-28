import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'

const names = ['game-lanterna','brisa-game','game-ponte-azul','sprites-brisa','game-orbita','app-caderno','app-farol','site-vento','cli-colmeia','tool-inicio','bot-correio','tool-ninho','ideias','estudos']
const read = path => readFileSync(path, 'utf8')
const model = stripTypeScriptTypes(read('plugin/src/model.ts')).split('\n').map(line => line.trimEnd()).join('\n')
const marks = {}
for (const theme of ['dark','light']) {
  for (const name of ['active','star','pulse']) {
    const id = name+'-'+theme
    marks[id] = 'data:image/png;base64,'+readFileSync('plugin/assets/'+id+'.png').toString('base64')
  }
}
const html = read('preview-src/index.html')
  .replace('/* CSS */', () => read('preview-src/panel.css'))
  .replace('/* MODEL */', () => model)
  .replace('/* NAMES */', () => JSON.stringify(names).replaceAll('<', '\\u003c'))
  .replace('/* MARKS */', () => JSON.stringify(marks))
  .replace('/* APP */', () => read('preview-src/panel.js'))
mkdirSync('preview', {recursive:true})
writeFileSync('preview/project-explorer.html', html)
console.log(names.length, 'nomes de projetos. Conversas e estados de demonstração.')
