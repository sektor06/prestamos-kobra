import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // En GitHub Pages la app vive en /prestamos-kobra/ ; en local y en un dominio propio, en /.
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
})
