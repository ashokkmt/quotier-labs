import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

const port = Number(process.env.WAILS_VITE_PORT || 5173)

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port,
    strictPort: true,
    ws: { protocol: 'ws', host: '127.0.0.1', clientPort: port },
  },
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
})
