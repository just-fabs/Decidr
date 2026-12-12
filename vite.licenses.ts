// Sammelt beim Bau der Einzeldatei die Lizenzhinweise der tatsächlich gebündelten Pakete.
// Quelle: die Modul-Pfade der gebauten Chunks (renderChunk) -> je Paket LICENSE-Datei bzw.
// package.json. Keine zusätzliche Abhängigkeit.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

export interface PackageLicense {
  name: string
  version: string
  license: string
  text: string
}

/** Paketwurzel aus einem Modul-Pfad (letztes node_modules/, auch @scope/name). */
export function packageRootOf(id: string): string | null {
  const clean = id.split('?')[0].replace(/\\/g, '/')
  const marker = '/node_modules/'
  const at = clean.lastIndexOf(marker)
  if (at < 0) return null
  const rest = clean.slice(at + marker.length).split('/')
  const len = rest[0].startsWith('@') ? 2 : 1
  return clean.slice(0, at + marker.length) + rest.slice(0, len).join('/')
}

// Pakete, die im Ergebnis stecken, aber nicht als eigener Modul-Pfad auftauchen:
//  - @dagrejs/graphlib: von @dagrejs/dagre vorgebündelt (dagre.esm.js)
//  - tailwindcss: Preflight-CSS steckt im CSS der Datei (per @import "tailwindcss")
export const ALSO_BUNDLED = ['@dagrejs/graphlib', 'tailwindcss']

export function collectLicenses(moduleIds: Iterable<string>): PackageLicense[] {
  const roots = new Set<string>()
  for (const id of moduleIds) {
    const root = packageRootOf(id)
    if (root) roots.add(root)
  }
  const names = new Set([...roots].map((r) => r.split('/node_modules/').pop()))
  for (const name of ALSO_BUNDLED) {
    if (names.has(name)) continue
    const root = path.resolve(process.cwd(), 'node_modules', name)
    if (!existsSync(path.join(root, 'package.json'))) throw new Error(`Lizenz: ${name} nicht in node_modules`)
    roots.add(root)
  }
  const result: PackageLicense[] = []
  for (const root of roots) {
    const pkgFile = path.join(root, 'package.json')
    if (!existsSync(pkgFile)) continue
    const pkg = JSON.parse(readFileSync(pkgFile, 'utf8')) as {
      name: string
      version: string
      license?: string | { type?: string }
      author?: string | { name?: string }
    }
    const license = typeof pkg.license === 'string' ? pkg.license : (pkg.license?.type ?? 'UNBEKANNT')
    const file = readdirSync(root).find((f) => /^(licen[sc]e|copying)(\.[a-z]+)?$/i.test(f))
    let text: string
    if (file) {
      text = readFileSync(path.join(root, file), 'utf8').trim()
    } else {
      const author = typeof pkg.author === 'string' ? pkg.author : pkg.author?.name
      text = `(Keine LICENSE-Datei im Paket. Lizenz laut package.json: ${license}${author ? `; Autor: ${author}` : ''}.)`
    }
    result.push({ name: pkg.name, version: pkg.version, license, text })
  }
  return result.sort((a, b) => a.name.localeCompare(b.name))
}

/** HTML-Kommentar mit allen Hinweisen. "--" wird entschärft, damit der Kommentar gültig bleibt. */
export function licenseComment(list: PackageLicense[]): string {
  const safe = (s: string) => s.replace(/-{2,}/g, (m) => m.split('').join(' '))
  const parts = list.map((p) => `=== ${p.name} ${p.version} (${p.license}) ===\n${safe(p.text)}`)
  return (
    '<!--\nIn dieser Datei gebündelte Pakete und ihre Lizenzhinweise (beim Bau aus den LICENSE-Dateien erzeugt).\n' +
    `Enthalten: ${list.map((p) => `${p.name} ${p.version} (${p.license})`).join(', ')}\n\n` +
    parts.join('\n\n') +
    '\n-->\n'
  )
}
