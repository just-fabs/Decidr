// Gegenprobe zur Prüfung: Kopien von dist-single/decidr.html mit eingebautem Fehler müssen
// rot werden, die unveränderte Datei grün. "mit neuem Hash": CSP-Hashes werden nach der
// Änderung neu berechnet, damit die Verweis-Regeln allein geprüft werden (nicht der Hash-Abgleich).
import { readFileSync } from 'node:fs'
import { checkHtml, sha } from './check-single-lib.mjs'

const base = readFileSync('dist-single/decidr.html', 'utf8')
const rehash = (h) => {
  const s = /<script\b[^>]*>([\s\S]*?)<\/script>/i.exec(h)[1]
  const c = /<style\b[^>]*>([\s\S]*?)<\/style>/i.exec(h)[1]
  return h.replace(/script-src '[^']*'/, `script-src ${sha(s)}`).replace(/style-src '[^']*'/, `style-src ${sha(c)}`)
}
const inHead = (x) => (h) => h.replace('</head>', `${x}</head>`)
const inScript = (x) => (h) => h.replace(/(<script\b[^>]*>)/, `$1${x}`)
const inStyle = (x) => (h) => h.replace(/(<style\b[^>]*>)/, `$1${x}`)
const cases = [
  ['src="https://…" (Anführungszeichen)', inHead('<img src="https://example.invalid/x.png">')],
  ['<iframe src = "…">', inHead('<iframe src = "https://example.invalid/"></iframe>')],
  ['<img src=https://… (ohne Anführungszeichen)', inHead('<img src=https://example.invalid/x.png>')],
  ['<link rel=stylesheet href=//… (ohne Protokoll)', inHead('<link rel=stylesheet href=//example.invalid/a.css>')],
  ['<meta http-equiv="refresh" …>', inHead('<meta http-equiv="refresh" content="0;url=https://example.invalid/">')],
  ['<script src=…>', inHead('<script src="a.js"></script>')],
  ['CSS @import "https://…" (neuer Hash)', (h) => rehash(inStyle('@import "https://example.invalid/a.css";')(h))],
  ['CSS url(https://…) (neuer Hash)', (h) => rehash(inStyle('a{background:url(https://example.invalid/a.png)}')(h))],
  ['@font-face src:url(https://…) (neuer Hash)', (h) => rehash(inStyle('@font-face{font-family:x;src:url(https://example.invalid/f.woff2)}')(h))],
  ['CSS image-set("https://…") (neuer Hash)', (h) => rehash(inStyle('a{background:image-set("https://example.invalid/a.png" 1x)}')(h))],
  ['JS fetch("https://…") (neuer Hash)', (h) => rehash(inScript('fetch("https://example.invalid/");')(h))],
  ['JS new Image().src="https://…" (neuer Hash)', (h) => rehash(inScript('new Image().src="https://example.invalid/x.png";')(h))],
  ['JS import("https://…") (neuer Hash)', (h) => rehash(inScript('import("https://example.invalid/m.js");')(h))],
  ['JS fetch(relativ) (neuer Hash)', (h) => rehash(inScript('fetch("./daten.json");')(h))],
  ['JS Skript geändert, CSP-Hash alt', inScript('console.log(1);')],
  ['CSP-Zeile entfernt', (h) => h.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '')],
  ["CSP aufgeweicht: connect-src https:", (h) => h.replace("connect-src 'none'", 'connect-src https:')],
  ["CSP aufgeweicht: 'unsafe-inline'", (h) => h.replace("style-src '", "style-src 'unsafe-inline' '")],
  ['Lizenzkommentar entfernt', (h) => h.slice(0, h.indexOf('<!--\nIn dieser'))],
]
let bad = 0
const clean = checkHtml(base)
console.log(`unverändert: ${clean.length === 0 ? 'grün (richtig)' : 'ROT (falsch): ' + clean.join('; ')}`)
if (clean.length) bad++
for (const [name, mutate] of cases) {
  const errs = checkHtml(mutate(base))
  const ok = errs.length > 0
  if (!ok) bad++
  console.log(`${ok ? 'rot (richtig)  ' : 'GRÜN (falsch)  '} ${name}${ok ? ' -> ' + errs[0] : ''}`)
}
if (bad) { console.error(`check-single-selftest: ${bad} Abweichung(en)`); process.exit(1) }
console.log(`check-single-selftest: OK (${cases.length} Gegenproben)`)
