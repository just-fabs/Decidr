// Prüft dist-single/decidr.html: genau eine Datei, nichts aus dem Netz, keine zweite Datei.
// Verboten: http(s):// bzw. //host in src=, href=, url(, @import, srcset=, action=, sowie
// relative Dateiverweise in src/href. Ausgenommen (bewusst): xmlns="http://…" (Namensraum, kein Abruf),
// Text/Strings im eingebetteten JS/CSS (z. B. Bibliotheks-Kommentare, "http://www.w3.org/2000/svg"
// in createElementNS) und data:-URIs. url(x) ohne / und . (minifizierte JS-Aufrufe wie url(r)) zählt nicht als Verweis. Für das Prüfen der Verweise wird <script>/<style>-Inhalt
// nur auf url(…)/@import geprüft, nicht auf src=/href=.
import { readdirSync, readFileSync } from 'node:fs'

const dir = 'dist-single'
const files = readdirSync(dir)
const errors = []
if (files.length !== 1 || files[0] !== 'decidr.html') {
  errors.push(`dist-single muss genau decidr.html enthalten, gefunden: ${files.join(', ') || '(leer)'}`)
}
const html = readFileSync(`${dir}/decidr.html`, 'utf8')

const external = /^\s*(https?:)?\/\//i
// 1) Attribute im HTML-Gerüst (Script- und Style-Inhalt vorher entfernt)
const shell = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '<script></script>').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '<style></style>')
for (const m of shell.matchAll(/\b(src|href|srcset|action|poster)\s*=\s*("([^"]*)"|'([^']*)')/gi)) {
  const v = m[3] ?? m[4]
  if (external.test(v)) errors.push(`${m[1]}="${v.slice(0, 80)}" (Netz)`)
  else if (!/^(data:|#)/i.test(v.trim())) errors.push(`${m[1]}="${v.slice(0, 80)}" (zweite Datei)`)
}
if (/<script\b[^>]*\bsrc=/i.test(html)) errors.push('<script src=…> gefunden')
// 2) url(…) und @import überall (CSS und JS-Strings)
for (const m of html.matchAll(/url\(\s*(["']?)([^)"']*)\1\s*\)/gi)) {
  const v = m[2]
  if (external.test(v)) errors.push(`url(${v.slice(0, 80)}) (Netz)`)
  else if (/[/.]/.test(v) && !/^(data:|#)/i.test(v.trim())) errors.push(`url(${v.slice(0, 80)}) (zweite Datei)`)
}
for (const m of html.matchAll(/@import\s+(url\()?\s*["']?([^"')\s;]+)/gi)) {
  errors.push(`@import ${m[2].slice(0, 80)}`)
}

if (errors.length) {
  console.error('check-single: FEHLER\n  ' + [...new Set(errors)].join('\n  '))
  process.exit(1)
}
console.log(`check-single: OK (${files.join(', ')}, ${html.length} Zeichen, keine externen Verweise)`)
