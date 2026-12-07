import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Pages is served at https://rohdyl.github.io/tavern-brawl-sim/
export default defineConfig({
  plugins: [react()],
  base: '/tavern-brawl-sim/',
  define: { __BUILD__: JSON.stringify('v0.4 · ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC') },
})
