// Zweite Vite-Konfiguration: baut Decidr als EINE Datei (dist-single/decidr.html).
// Aufruf: npm run build:single. Der normale Bau (vite.config.ts, dist/) bleibt unberührt.
import { createHash } from 'node:crypto'
import { defineConfig, mergeConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { baseConfig } from './vite.config.base'
import { collectLicenses, licenseComment } from './vite.licenses'

const iconDataUri =
  'data:image/svg+xml;base64,' +
  readFileSync(path.resolve(__dirname, 'public/decidr-icon.svg')).toString('base64')

// Entfernt alles, was beim Öffnen eine Netzanfrage oder zweite Datei auslöst.
function offlineHtml(): Plugin {
  return {
    name: 'decidr-offline-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html
          .replace(/^[ \t]*<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\r?\n?/gm, '')
          .replace(/(<link rel="icon"[^>]*href=")[^"]*(")/, `$1${iconDataUri}$2`)
      },
    },
  }
}

// Content-Security-Policy (nur in der Einzeldatei): sperrt Laden aus dem Netz und Senden ins Netz (Seitenwechsel sperrt eine CSP nicht).
// Erlaubt ist nur, was die App lokal braucht: das eine eingebettete Skript und CSS (per Hash,
// nicht per 'unsafe-inline'), data: nur für das Symbol (der Datei-Download braucht kein img-src).
function cspFor(html: string): string {
  const hash = (re: RegExp) => {
    const body = re.exec(html)?.[1]
    if (body === undefined) throw new Error(`CSP: Block nicht gefunden: ${re}`)
    return `'sha256-${createHash('sha256').update(body).digest('base64')}'`
  }
  return [
    "default-src 'none'",
    `script-src ${hash(/<script\b[^>]*>([\s\S]*?)<\/script>/)}`,
    `style-src ${hash(/<style\b[^>]*>([\s\S]*?)<\/style>/)}`,
    'img-src data:',
    "connect-src 'none'",
    "font-src 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "worker-src 'none'",
    "manifest-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}

// Merkt sich die gebündelten Module (für die Lizenzhinweise).
const bundledModules = new Set<string>()
function collectBundledModules(): Plugin {
  return {
    name: 'decidr-collect-modules',
    renderChunk(_code, chunk) {
      for (const id of chunk.moduleIds) bundledModules.add(id)
      return null
    },
  }
}

// Letzter Schritt: CSP-Zeile einsetzen, Lizenzhinweise anhängen, Datei in decidr.html umbenennen.
function finalizeSingle(): Plugin {
  return {
    name: 'decidr-finalize-single',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const page = bundle['index.html']
        if (!page || page.type !== 'asset') return
        let html = String(page.source)
        const csp = cspFor(html)
        if (!/<meta charset="UTF-8" \/>/.test(html)) throw new Error('meta charset nicht gefunden')
        html = html.replace(
          /(<meta charset="UTF-8" \/>)/,
          `$1\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
        )
        html = html.replace(/\s*$/, '\n') + licenseComment(collectLicenses(bundledModules))
        page.source = html
        delete bundle['index.html']
        page.fileName = 'decidr.html'
        bundle['decidr.html'] = page
      },
    },
  }
}

export default mergeConfig(
  baseConfig,
  defineConfig({
    plugins: [collectBundledModules(), offlineHtml(), viteSingleFile(), finalizeSingle()],
    publicDir: false, // Symbol steckt als Data-URI in der Datei, kein public/-Kopieren
    build: {
      outDir: 'dist-single',
      emptyOutDir: true,
      modulePreload: { polyfill: false }, // kein fetch( aus dem Vite-Polyfill in der Datei
    },
  }),
)
