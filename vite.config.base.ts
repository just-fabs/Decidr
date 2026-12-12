// Gemeinsame Basis beider Vite-Konfigurationen (vite.config.ts und vite.config.single.ts):
// Plugins und Alias stehen nur hier, damit sie nicht auseinanderlaufen.
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export const baseConfig = {
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
}
