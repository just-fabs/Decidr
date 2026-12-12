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
// Je Fall: [Name, Änderung, erwarteter Grund (Textteil einer Fehlermeldung)]
const ctl = (h) => h.replace("connect-src 'none'", 'connect-src https:')
const cases = [
  ['src="https://…" (Anführungszeichen)', inHead('<img src="https://example.invalid/x.png">'), 'src=https://example.invalid/x.png (Netz)'],
  ['<iframe src = "…">', inHead('<iframe src = "https://example.invalid/"></iframe>'), 'iframe/frame/object/embed/form'],
  ['<img src=https://… (ohne Anführungszeichen)', inHead('<img src=https://example.invalid/x.png>'), 'src=https://example.invalid/x.png (Netz)'],
  ['<img src=https://reactflow.dev/x (ohne Anführungszeichen, erlaubter Host)', inHead('<img src=https://reactflow.dev/x.png>'), 'src=https://reactflow.dev/x.png (Netz)'],
  ['<link rel=stylesheet href=//… (ohne Protokoll)', inHead('<link rel=stylesheet href=//example.invalid/a.css>'), 'href=//example.invalid/a.css (Netz)'],
  ['Text //reactflow.dev/x (ohne Protokoll, erlaubter Host)', inHead('<p> //reactflow.dev/x </p>'), 'Adresse ohne Protokoll'],
  ['<meta http-equiv="refresh" …>', inHead('<meta http-equiv="refresh" content="0;url=https://example.invalid/">'), '<meta http-equiv="refresh"> gefunden'],
  ['<meta http-equiv=refresh content="0;url=x.html"> (relativ)', inHead('<meta http-equiv=refresh content="0;url=x.html">'), '<meta http-equiv="refresh"> gefunden'],
  ['<script src=…>', inHead('<script src="a.js"></script>'), '<script src=…> gefunden'],
  ['CSS @import "https://…" (neuer Hash)', (h) => rehash(inStyle('@import "https://example.invalid/a.css";')(h)), '@import https://example.invalid/a.css'],
  ['CSS url(https://…) (neuer Hash)', (h) => rehash(inStyle('a{background:url(https://example.invalid/a.png)}')(h)), 'url(https://example.invalid/a.png) (Netz)'],
  ['@font-face src:url(https://…) (neuer Hash)', (h) => rehash(inStyle('@font-face{font-family:x;src:url(https://example.invalid/f.woff2)}')(h)), 'url(https://example.invalid/f.woff2) (Netz)'],
  ['CSS image-set("https://…") (neuer Hash)', (h) => rehash(inStyle('a{background:image-set("https://example.invalid/a.png" 1x)}')(h)), 'Adresse nicht auf der Positivliste: https://example.invalid/a.png'],
  ['JS fetch("https://…") (neuer Hash)', (h) => rehash(inScript('fetch("https://example.invalid/");')(h)), 'Muster fetch('],
  ['JS new Image().src="https://…" (neuer Hash)', (h) => rehash(inScript('new Image().src="https://example.invalid/x.png";')(h)), 'Adresse nicht auf der Positivliste: https://example.invalid/x.png'],
  ['JS import("https://…") (neuer Hash)', (h) => rehash(inScript('import("https://example.invalid/m.js");')(h)), 'Muster import('],
  ['JS fetch(relativ) (neuer Hash)', (h) => rehash(inScript('fetch("./daten.json");')(h)), 'Muster fetch('],
  ['Positivliste: https://reactflow.dev.evil.example/ (Präfix ohne Grenze)', (h) => rehash(inScript('var a="https://reactflow.dev.evil.example/x";')(h)), 'Adresse nicht auf der Positivliste: https://reactflow.dev.evil.example/x'],
  ['Positivliste: https://reactflow.dev@evil.example/ (Benutzerteil)', (h) => rehash(inScript('var a="https://reactflow.dev@evil.example/x";')(h)), 'Adresse nicht auf der Positivliste: https://reactflow.dev@evil.example/x'],
  ['Positivliste: https://react.dev/errors/../x (Pfad ausgebrochen)', (h) => rehash(inScript('var a="https://react.dev/errors/../x";')(h)), 'Adresse nicht auf der Positivliste: https://react.dev/errors/../x'],
  ['JS Skript geändert, CSP-Hash alt', inScript('console.log(1);'), 'CSP: script-src passt nicht'],
  ['CSP-Zeile entfernt', (h) => h.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ''), 'CSP-Zeile: erwartet 1, gefunden 0'],
  ["CSP aufgeweicht: connect-src https:", ctl, "CSP: connect-src muss 'none' sein"],
  ["CSP aufgeweicht: 'unsafe-inline'", (h) => h.replace("style-src '", "style-src 'unsafe-inline' '"), 'CSP enthält unsafe-*'],
  ['CSP: img-src data: blob:', (h) => h.replace('img-src data:', 'img-src data: blob:'), 'CSP: img-src muss "data:" sein'],
  ['CSP: img-src data: https://reactflow.dev (erlaubter Host)', (h) => h.replace('img-src data:', 'img-src data: https://reactflow.dev'), 'CSP: img-src muss "data:" sein'],
  ['Lizenzkommentar entfernt', (h) => h.slice(0, h.indexOf('<!--\nIn dieser')), 'Lizenzkommentar fehlt'],
  ['Lizenzhinweis @dagrejs/graphlib entfernt', (h) => h.replace('=== @dagrejs/graphlib ', '=== x '), 'Lizenzhinweis fehlt für @dagrejs/graphlib'],
  ['Lizenzhinweis tailwindcss entfernt', (h) => h.replace('=== tailwindcss ', '=== x '), 'Lizenzhinweis fehlt für tailwindcss'],
]
let bad = 0
const clean = checkHtml(base)
console.log(`unverändert: ${clean.length === 0 ? 'grün (richtig)' : 'ROT (falsch): ' + clean.join('; ')}`)
if (clean.length) bad++
for (const [name, mutate, reason] of cases) {
  const errs = checkHtml(mutate(base))
  const hit = errs.find((e) => e.includes(reason))
  if (!hit) bad++
  console.log(
    hit
      ? `rot (richtig)  ${name} -> ${hit}`
      : `FALSCH (${errs.length ? 'anderer Grund' : 'grün'})  ${name}; erwartet "${reason}", gefunden: ${errs.join(' | ') || '-'}`,
  )
}
if (bad) { console.error(`check-single-selftest: ${bad} Abweichung(en)`); process.exit(1) }
console.log(`check-single-selftest: OK (${cases.length} Gegenproben)`)
