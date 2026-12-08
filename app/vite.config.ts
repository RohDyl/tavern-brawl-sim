import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// Pages is served at https://rohdyl.github.io/tavern-brawl-sim/
export default defineConfig({
  plugins: [react()],
  base: '/tavern-brawl-sim/',
  // second entry: the mobile-first test UI at /tavern-brawl-sim/mobile/
  build: { rollupOptions: { input: { main: at('./index.html'), mobile: at('./mobile/index.html') } } },
  define: { __BUILD__: JSON.stringify('v0.4 · ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC') },
})
