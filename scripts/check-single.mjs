// Prüft dist-single/decidr.html: genau eine Datei, Markup/CSP/Lizenzhinweis statisch (Regeln in
// check-single-lib.mjs). Die Wirkung der CSP im Browser belegt diese Prüfung nicht.
import { readdirSync, readFileSync } from 'node:fs'
import { checkHtml } from './check-single-lib.mjs'

const dir = 'dist-single'
const files = readdirSync(dir)
const errors = []
if (files.length !== 1 || files[0] !== 'decidr.html') {
  errors.push(`dist-single muss genau decidr.html enthalten, gefunden: ${files.join(', ') || '(leer)'}`)
}
const html = readFileSync(`${dir}/decidr.html`, 'utf8')
errors.push(...checkHtml(html))

if (errors.length) {
  console.error('check-single: FEHLER\n  ' + errors.join('\n  '))
  process.exit(1)
}
console.log(`check-single: OK (${files.join(', ')}, ${html.length} Zeichen, Markup ohne Netzverweise, CSP-Zeile vorhanden, Lizenzhinweise vorhanden)`)
