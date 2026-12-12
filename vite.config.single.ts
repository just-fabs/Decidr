// Zweite Vite-Konfiguration: baut Decidr als EINE Datei (dist-single/decidr.html).
// Aufruf: npm run build:single. Der normale Bau (vite.config.ts, dist/) bleibt unberührt.
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'
import path from 'node:path'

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

// Benennt die einzige Ausgabedatei index.html in decidr.html um.
function renameToDecidr(): Plugin {
  return {
    name: 'decidr-rename-output',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html']
      if (page) {
        delete bundle['index.html']
        page.fileName = 'decidr.html'
        bundle['decidr.html'] = page
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineHtml(), viteSingleFile(), renameToDecidr()],
  publicDir: false, // Symbol steckt als Data-URI in der Datei, kein public/-Kopieren
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  build: { outDir: 'dist-single', emptyOutDir: true },
})
