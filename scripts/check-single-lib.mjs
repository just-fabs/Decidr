// Prüflogik für dist-single/decidr.html (statisch, ohne Browser).
// Was geprüft wird:
//  1. Markup: keine Verweise auf Netz oder zweite Datei in src/href/srcset/action/poster
//     (mit und ohne Anführungszeichen), kein <meta http-equiv="refresh">, kein <base>,
//     kein <script src>, url(…)/@import überall.
//  2. Jede http(s)://-Adresse in der Datei muss auf der Positivliste stehen (Namensräume und
//     Fehlertexte, kein Abruf). Verglichen wird die geparste Adresse (Protokoll, Host exakt,
//     Pfad mit Grenze), nicht ein Textanfang. Neue Adressen machen die Prüfung rot.
//  3. Skripte: kein fetch(, XMLHttpRequest, WebSocket, sendBeacon, EventSource, import(, Worker.
//     (Nur Muster-Suche. Die CSP sperrt im Browser das Laden und Senden (Skripte, Stile, Bilder,
//     Schriften, fetch/XHR/WebSocket/sendBeacon, Frames, Formulare). Einen Seitenwechsel (Link,
//     location, window.open, meta refresh) kann eine CSP NICHT sperren: dass die Datei keine
//     fremde Adresse enthält, prüft nur die Positivliste in Punkt 2.)
//  4. Die CSP-Zeile (<meta http-equiv="Content-Security-Policy">) ist genau einmal da, sperrt
//     alles (default-src/connect-src 'none'), enthält kein unsafe-*, kein http:/https:/*, und die
//     Hashes passen zum eingebetteten Skript und CSS.
//  5. Der Lizenzkommentar am Dateiende ist da.
// Nicht geprüft: ob die CSP im Browser greift (das belegt der Playwright-Lauf, nicht diese Datei).
import { createHash } from 'node:crypto'

// Erlaubt: Protokoll + Host exakt (kein Teilstring), optional Pfad-Präfix (Grenze am '/').
export const URL_ALLOWLIST = [
  { protocol: 'http:', host: 'www.w3.org' }, // XML-/SVG-/MathML-Namensräume (Text, kein Abruf)
  { protocol: 'https:', host: 'react.dev', pathPrefix: '/errors/' }, // Fehlertext von React
  { protocol: 'https:', host: 'reactflow.dev' }, // Fehlertext/Attribution von React Flow (ausgeblendet)
  { protocol: 'https:', host: 'pro.reactflow.dev' },
]
export function isAllowedUrl(text) {
  let u
  try {
    u = new URL(text)
  } catch {
    return false
  }
  if (u.username || u.password) return false
  return URL_ALLOWLIST.some(
    (p) => u.protocol === p.protocol && u.hostname === p.host && (!p.pathPrefix || u.pathname.startsWith(p.pathPrefix)),
  )
}
export const REQUIRED_LICENSES = ['@dagrejs/graphlib', 'tailwindcss']
export const LICENSE_MARKER = '<!--\nIn dieser Datei gebündelte Pakete'

const EXTERNAL = /^\s*(https?:)?\/\//i
const SCRIPT_RE = /<script\b[^>]*>([\s\S]*?)<\/script>/gi
const STYLE_RE = /<style\b[^>]*>([\s\S]*?)<\/style>/gi

export const sha = (s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`

export function checkHtml(html) {
  const errors = []
  const at = html.indexOf(LICENSE_MARKER)
  let body = html
  if (at < 0) errors.push('Lizenzkommentar fehlt')
  else {
    const end = html.indexOf('-->', at)
    if (end < 0 || html.slice(end + 3).trim() !== '') errors.push('Lizenzkommentar muss das Dateiende sein')
    body = html.slice(0, at)
    const notice = html.slice(at, end)
    for (const name of REQUIRED_LICENSES) {
      if (!notice.includes(`=== ${name} `)) errors.push(`Lizenzhinweis fehlt für ${name}`)
    }
  }

  // 1) Markup-Gerüst (Script/Style-Inhalt vorher entfernt)
  const shell = body.replace(SCRIPT_RE, '<script></script>').replace(STYLE_RE, '<style></style>')
  for (const m of shell.matchAll(/\b(src|href|srcset|action|poster|data|formaction|ping)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'<>`]+))/gi)) {
    const v = m[3] ?? m[4] ?? m[5]
    if (EXTERNAL.test(v)) errors.push(`${m[1]}=${v.slice(0, 60)} (Netz)`)
    else if (!/^(data:|#)/i.test(v.trim())) errors.push(`${m[1]}=${v.slice(0, 60)} (zweite Datei)`)
  }
  if (/<script\b[^>]*\bsrc\s*=/i.test(body)) errors.push('<script src=…> gefunden')
  if (/<base\b/i.test(shell)) errors.push('<base> gefunden')
  if (/<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh/i.test(shell)) errors.push('<meta http-equiv="refresh"> gefunden')
  if (/<(iframe|frame|object|embed|form)\b/i.test(shell)) errors.push('iframe/frame/object/embed/form im Markup')

  // 2) url(…) und @import überall
  for (const m of body.matchAll(/url\(\s*(["']?)([^)"']*)\1\s*\)/gi)) {
    const v = m[2]
    if (EXTERNAL.test(v)) errors.push(`url(${v.slice(0, 60)}) (Netz)`)
    else if (/[/.]/.test(v) && !/^(data:|#)/i.test(v.trim())) errors.push(`url(${v.slice(0, 60)}) (zweite Datei)`)
  }
  for (const m of body.matchAll(/@import\s+(url\()?\s*["']?([^"')\s;]+)/gi)) errors.push(`@import ${m[2].slice(0, 60)}`)

  // 3) Jede Adresse gegen die Positivliste
  for (const m of body.matchAll(/https?:\/\/[^\s"'`)<>\\]+/gi)) {
    if (!isAllowedUrl(m[0])) errors.push(`Adresse nicht auf der Positivliste: ${m[0].slice(0, 60)}`)
  }
  for (const m of body.matchAll(/(["'(=\s])(\/\/[a-z0-9-]+(\.[a-z0-9-]+)+[^\s"')]*)/gi)) {
    errors.push(`Adresse ohne Protokoll: ${m[2].slice(0, 60)}`)
  }

  // 4) Muster für Netzzugriffe in Skripten
  for (const [name, re] of [
    ['fetch(', /\bfetch\s*\(/],
    ['XMLHttpRequest', /XMLHttpRequest/],
    ['WebSocket', /WebSocket/],
    ['sendBeacon', /sendBeacon/],
    ['EventSource', /EventSource/],
    ['import(', /\bimport\s*\(/],
    ['Worker', /\b(Shared)?Worker\s*\(/],
    ['serviceWorker', /serviceWorker/],
  ]) {
    if (re.test(body)) errors.push(`Muster ${name} im Skript`)
  }

  // 5) CSP
  const metas = [...body.matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']?Content-Security-Policy["']?[^>]*>/gi)]
  if (metas.length !== 1) errors.push(`CSP-Zeile: erwartet 1, gefunden ${metas.length}`)
  else {
    const content = /content\s*=\s*"([^"]*)"/i.exec(metas[0][0])?.[1] ?? ''
    const dirs = Object.fromEntries(content.split(';').map((d) => d.trim()).filter(Boolean).map((d) => [d.split(/\s+/)[0], d.split(/\s+/).slice(1)]))
    for (const d of ['default-src', 'connect-src']) {
      if (dirs[d]?.join(' ') !== "'none'") errors.push(`CSP: ${d} muss 'none' sein`)
    }
    if (/unsafe-|\*|\bhttps?:|\bws:|\bwss:/i.test(content)) errors.push('CSP enthält unsafe-*, * oder http(s):/ws:')
    const scripts = [...body.matchAll(SCRIPT_RE)].map((m) => sha(m[1]))
    const styles = [...body.matchAll(STYLE_RE)].map((m) => sha(m[1]))
    if (scripts.length !== 1 || (dirs['script-src'] ?? []).join(' ') !== scripts[0]) errors.push('CSP: script-src passt nicht zum einen eingebetteten Skript')
    if (styles.length !== 1 || (dirs['style-src'] ?? []).join(' ') !== styles[0]) errors.push('CSP: style-src passt nicht zum einen eingebetteten CSS')
    for (const d of ['img-src']) {
      if ((dirs[d] ?? []).join(' ') !== 'data:') errors.push(`CSP: ${d} muss "data:" sein`)
    }
  }
  return [...new Set(errors)]
}
