// Recorrido de la revisión de UI (docs/ui-review): cada pantalla y estado en móvil y escritorio, claro y oscuro, y con
// zoom al 200 %, con capturas, axe-core y medidas de texto y objetivos táctiles. No corre con `npm run e2e`.
// Uso: UI_FASE=antes npx playwright test -c scripts/ui-review/playwright.config.ts
import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'
import base from '../../playwright.config.ts'

const movil = { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } }
const escritorio = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  workers: 6,
  reporter: 'list',
  timeout: 180_000,
  use: { baseURL: base.use?.baseURL },
  projects: [
    { name: 'movil', use: movil },
    { name: 'escritorio', use: escritorio },
    { name: 'movil-oscuro', use: { ...movil, colorScheme: 'dark' } },
    { name: 'escritorio-oscuro', use: { ...escritorio, colorScheme: 'dark' } },
    // Zoom al 200 % de una pantalla de 1440 × 900: 720 × 450 px CSS con el doble de densidad.
    { name: 'zoom200', use: { ...devices['Desktop Chrome'], viewport: { width: 720, height: 450 }, deviceScaleFactor: 2 } },
  ],
  // El servidor de las pruebas, desde la raíz del repo (si no, corre en esta carpeta).
  webServer: { ...(base.webServer as object), cwd: fileURLToPath(new URL('../..', import.meta.url)) } as typeof base.webServer,
})
