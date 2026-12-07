import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Pages is served at https://rohdyl.github.io/tavern-brawl-sim/
export default defineConfig({
  plugins: [react()],
  base: '/tavern-brawl-sim/',
})
