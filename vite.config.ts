/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { devApi } from './server/dev-api.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devApi()],
  // 3000 = BETTER_AUTH_URL local (.env.example) y URI de redirección de Google: si cambia, cambian ambas.
  server: { port: 3000, strictPort: true },
  // El worker del molde importa cada diseño bajo demanda: en formato ES Vite los separa en archivos.
  worker: { format: 'es' },
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'server/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30_000,
  },
})
