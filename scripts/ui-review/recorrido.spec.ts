// Recorre la app como una usuaria y guarda, por pantalla y estado: captura (docs/ui-review/<fase>/<proyecto>/),
// violaciones de axe-core (WCAG 2.2 A y AA) y medidas propias: título, desborde horizontal, objetivos de menos de
// 44 y 24 px, textos de menos de 14 px, cuerpo de menos de 16 px y cuántos controles hay a la vista.
import { mkdirSync, writeFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test'
import { Canvas } from '../../tests/helpers/png.ts'
import { guardado } from '../../e2e/ayuda.ts'

const FASE = process.env.UI_FASE ?? 'antes'
const ETIQUETAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

interface Medida {
  titulo: string
  desborde: number
  controles: number
  campos: number
  menos44: number
  menos24: number
  ejemplos44: string[]
  texto14: number
  ejemplos14: string[]
  cuerpo16: number
  ejemplos16: string[]
}

/** Se evalúa en la página. */
function medir(): Medida {
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return false
    const s = getComputedStyle(el)
    return s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[inert], [aria-hidden="true"]')
  }
  const desc = (el: Element, extra = '') => {
    const c = typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''
    const txt = (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)
    return `${el.tagName.toLowerCase()}${c} "${txt}" ${extra}`.trim()
  }
  const controles = [
    ...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [tabindex]:not([tabindex="-1"])'),
  ].filter(visible)
  // Enlaces dentro de una frase: la excepción "en línea" de 2.5.8.
  const enLinea = (el: Element) => el.tagName === 'A' && !el.className && (el.parentElement?.textContent ?? '').trim().length > (el.textContent ?? '').trim().length + 15
  const chicos = controles
    .filter((el) => !enLinea(el))
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width < 44 || r.height < 44)
  // Los textos de un dibujo SVG (molde, plano) escalan con el dibujo: no son texto de la interfaz.
  const conTexto = [...document.body.querySelectorAll('*')].filter(
    (el) => visible(el) && !el.closest('svg') && [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 1),
  )
  const px = (el: Element) => parseFloat(getComputedStyle(el).fontSize)
  const t14 = conTexto.filter((el) => px(el) < 14)
  const c16 = conTexto.filter((el) => ['P', 'LI', 'DD', 'BLOCKQUOTE'].includes(el.tagName) && px(el) < 16)
  return {
    titulo: document.title,
    desborde: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    controles: controles.length,
    campos: controles.filter((el) => ['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)).length,
    menos44: chicos.length,
    menos24: chicos.filter(({ r }) => r.width < 24 || r.height < 24).length,
    ejemplos44: chicos.slice(0, 6).map(({ el, r }) => desc(el, `${Math.round(r.width)}×${Math.round(r.height)}`)),
    texto14: t14.length,
    ejemplos14: [...new Set(t14.map((el) => desc(el, `${px(el)}px`)))].slice(0, 6),
    cuerpo16: c16.length,
    ejemplos16: [...new Set(c16.map((el) => desc(el, `${px(el)}px`)))].slice(0, 4),
  }
}

class Recorrido {
  datos: Record<string, unknown>[] = []
  page: Page
  info: TestInfo
  grupo: string
  constructor(page: Page, info: TestInfo, grupo: string) {
    this.page = page
    this.info = info
    this.grupo = grupo
  }

  get dir() {
    return `docs/ui-review/${FASE}/${this.info.project.name}`
  }

  /** Captura la página (o una zona) y la mide. Claro en móvil y escritorio: página completa; el resto, lo que se ve. */
  async capturar(nombre: string, zona?: Locator, esperar = true) {
    const { page } = this
    if (esperar) await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.waitForTimeout(300)
    mkdirSync(this.dir, { recursive: true })
    const completa = ['movil', 'escritorio'].includes(this.info.project.name)
    const ruta = `${this.dir}/${nombre}.jpg`
    if (zona) await zona.screenshot({ path: ruta, type: 'jpeg', quality: 70, animations: 'disabled', scale: 'css' })
    else await page.screenshot({ path: ruta, type: 'jpeg', quality: 70, fullPage: completa, animations: 'disabled', scale: 'css' })
    let axe = new AxeBuilder({ page }).withTags(ETIQUETAS)
    if (zona) axe = axe.include(await zona.evaluate((el) => (el.id ? `#${el.id}` : el.className ? `.${String(el.className).trim().split(/\s+/)[0]}` : el.tagName.toLowerCase())))
    const r = await axe.analyze()
    this.datos.push({
      nombre,
      ruta: new URL(page.url()).hash || '#/',
      zona: Boolean(zona),
      ...(await page.evaluate(medir)),
      axe: r.violations.map((v) => ({ id: v.id, impacto: v.impact, ayuda: v.help, nodos: v.nodes.length, ejemplos: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) })),
    })
  }

  guardar() {
    mkdirSync(this.dir, { recursive: true })
    writeFileSync(`${this.dir}/datos-${this.grupo}.json`, JSON.stringify(this.datos, null, 1))
  }
}

async function sesion(page: Page, info: TestInfo, grupo: string, marca = false) {
  const r = await page.request.post('/api/test/session', { data: { email: `ui-${grupo}-${info.project.name}@example.com` } })
  await page.context().addCookies((await r.json()).cookies)
  if (marca) await page.request.put('/api/brand', { data: { nombre: 'Taller Luz', responsable: 'Marta', coleccion: 'Verano 2027', tallas: ['S', 'M', 'L'], colores: ['Negro', 'Coral'] } })
}

function foto(): Buffer {
  const c = new Canvas(300, 400, [248, 248, 246])
  c.rect(90, 60, 120, 220, [31, 95, 107])
  c.rect(90, 280, 120, 60, [255, 127, 80])
  return Buffer.from(c.png())
}

test('a: sin sesión (catálogo, diseño, molde, pasos, revisión)', async ({ page }, info) => {
  const r = new Recorrido(page, info, 'a')
  await page.goto('/')
  await expect(page.locator('.preset').first()).toBeVisible()
  await r.capturar('a01-catalogo')
  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('vestido de baño')
  await r.capturar('a02-busqueda')
  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('zzzz qqqq')
  await r.capturar('a03-busqueda-sin-resultados')

  await page.goto('/#/catalogo/vestido-bano-enterizo')
  await r.capturar('a04-diseno')
  await page.goto('/#/catalogo/vestido-bano-enterizo/ficha')
  await r.capturar('a05-diseno-ficha-y-plano')
  await page.goto('/#/catalogo/vestido-bano-enterizo/molde')
  await expect(page.locator('.molde-papel').first()).toBeVisible({ timeout: 30_000 })
  await r.capturar('a06-molde-propio')
  await page.goto('/#/catalogo/aaron/molde')
  await expect(page.locator('.molde-papel').first()).toBeVisible({ timeout: 30_000 })
  await r.capturar('a07-molde-freesewing')
  await page.getByRole('tab', { name: 'Tizada' }).click()
  await page.waitForTimeout(1500)
  await r.capturar('a08-tizada')
  await page.getByRole('tab', { name: 'Molde' }).click()
  await page.getByRole('button', { name: 'Proyectar en la mesa' }).first().click()
  await expect(page.getByRole('dialog', { name: 'Proyector' })).toBeVisible()
  await r.capturar('a09-proyector')
  await page.keyboard.press('Escape')

  await page.goto('/#/catalogo/vestido-bano-enterizo/pasos')
  await r.capturar('a10-paso-a-paso')
  await page.goto('/#/catalogo/simone/pasos')
  await r.capturar('a11-paso-a-paso-en-ingles')
  await page.goto('/#/fichas')
  await r.capturar('a12-pide-sesion')
  await page.goto('/#/revision')
  await r.capturar('a13-revision-modista')
  await page.goto('/#/no-existe')
  await r.capturar('a14-ruta-desconocida')
  r.guardar()
})

test('b: primer uso (fichas vacías, cuenta, asistente, Mi taller, crear ficha, editor)', async ({ page }, info) => {
  const r = new Recorrido(page, info, 'b')
  await sesion(page, info, 'b')
  await page.goto('/#/fichas')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await r.capturar('b01-mis-fichas-vacia')
  await page.locator('.cuenta-boton').click()
  await r.capturar('b02-menu-cuenta')
  await page.keyboard.press('Escape')
  await page.goto('/#/mis-costos')
  await expect(page.getByRole('heading', { name: 'Mis costos' })).toBeVisible()
  await r.capturar('b03-mis-costos')
  await page.getByText('Opciones del contador').click()
  await r.capturar('b03b-mis-costos-contador')
  await page.goto('/#/mis-datos')
  await r.capturar('b04-mis-datos')

  // Primer uso (UI_AUDIT U-01): "Arma tu taller" en 3 pasos y, después, Mi taller.
  await page.goto('/#/bienvenida')
  await expect(page.getByLabel('Marca', { exact: true })).toBeVisible()
  await r.capturar('b06-arma-tu-taller')
  await page.getByLabel('Marca', { exact: true }).fill('Taller Luz')
  await page.getByLabel('Responsable de las fichas').fill('Marta')
  await page.getByLabel('Colección actual').fill('Verano 2027')
  await page.getByRole('button', { name: 'Guardar y seguir' }).click()
  await expect(page.getByRole('heading', { name: 'Paso 2 de 3: Tallas y colores' })).toBeFocused()
  await page.getByLabel('Color 1').fill('Negro')
  await page.getByLabel('Color 2').fill('Coral')
  await r.capturar('b06b-arma-tu-taller-tallas')
  await page.getByRole('button', { name: 'Guardar y seguir' }).click()
  await expect(page.getByRole('heading', { name: /^Paso 3 de 3/ })).toBeFocused()
  await r.capturar('b06c-arma-tu-taller-tarifas')
  await page.getByRole('button', { name: 'Guardar y terminar' }).click()
  await expect(page.getByRole('heading', { name: 'Listo. ¿Qué quieres hacer primero?' })).toBeVisible()
  await r.capturar('b06d-arma-tu-taller-listo')
  await page.goto('/#/mi-taller')
  await expect(page.getByLabel('Marca', { exact: true })).toHaveValue('Taller Luz')
  await r.capturar('b06e-mi-taller')

  await page.goto('/#/catalogo/vestido-bano-enterizo/ficha')
  const crear = page.getByRole('button', { name: 'Crear ficha con este diseño' })
  await expect(crear).toBeEnabled({ timeout: 30_000 })
  await r.capturar('b05-ficha-y-plano-con-sesion')
  await crear.click()
  await expect(page.getByRole('heading', { name: 'Ficha VB-001' })).toBeVisible({ timeout: 30_000 })
  await expect(guardado(page)).toBeVisible({ timeout: 20_000 })
  await r.capturar('b07-editor-desde-diseno')
  const id = /#\/fichas\/([\w-]+)/.exec(page.url())?.[1]

  // El editor en tres partes (UI_AUDIT E-02).
  await page.getByRole('tab', { name: /^Corte y costos/ }).click()
  const hojas = page.getByRole('region', { name: 'Materiales, procesos y costos' })
  await hojas.scrollIntoViewIfNeeded()
  await r.capturar('b08-hoja-materiales', hojas)
  await hojas.getByRole('tab', { name: 'Procesos' }).click()
  await r.capturar('b09-hoja-procesos', hojas)
  await hojas.getByRole('tab', { name: 'Costos' }).click()
  await r.capturar('b10-hoja-costos', hojas)
  await page.getByRole('tab', { name: /^Compartir/ }).click()
  const compartir = page.getByRole('region', { name: 'Cotizar y compartir' })
  await compartir.scrollIntoViewIfNeeded()
  await r.capturar('b11-cotizacion', compartir)
  await compartir.getByRole('tab', { name: 'Compras' }).click()
  await r.capturar('b12-compras', compartir)
  await compartir.getByRole('tab', { name: 'Orden de corte' }).click()
  await page.waitForTimeout(1500)
  await r.capturar('b13-orden-de-corte', compartir)

  await page.goto(`/#/fichas/${id}/molde`)
  await expect(page.getByRole('button', { name: 'Guardar en la ficha' })).toBeEnabled({ timeout: 30_000 })
  await r.capturar('b14-molde-del-proyecto')

  await page.goto('/#/fichas')
  await page.getByRole('button', { name: 'Nueva ficha' }).click()
  await expect(page.getByRole('heading', { name: /^Ficha / })).toBeVisible()
  await expect(guardado(page)).toBeVisible({ timeout: 20_000 })
  await r.capturar('b15-editor-en-blanco')
  await page.goto('/#/fichas')
  await expect(page.locator('main a[href^="#/fichas/"]').first()).toBeVisible()
  await r.capturar('b16-mis-fichas-con-fichas')
  r.guardar()
})

test('c: foto con IA y clientas', async ({ page }, info) => {
  const r = new Recorrido(page, info, 'c')
  await sesion(page, info, 'c', true)
  await page.route('**/api/ai/foto', async (route) => {
    const hex = (route.request().headers()['x-colores'] ?? '').split(',')
    await route.fulfill({
      json: {
        analisis: {
          tipo: 'vestido-de-bano',
          preset: 'vestido-bano-enterizo',
          opciones: { escote: 'v' },
          descripcion: 'Vestido de baño enterizo en lycra, escote en V y franja inferior en contraste.',
          specs: [
            { label: 'Escote', text: 'Elástico de baño doblado hacia adentro con zigzag.', punto: [170, 500] },
            { label: 'Franja', text: 'Unión con fileteadora de 4 hilos.', punto: [720, 500] },
          ],
          lupas: [{ box_2d: [140, 420, 260, 580], texto: 'Acabado del escote' }],
          tela: 'licra-bano',
          avios: [],
          procesos: [],
          colores: hex.map((x, i) => ({ hex: x, nombre: ['Azul petróleo', 'Coral'][i] ?? '' })),
        },
      },
    })
  })
  await page.goto('/#/fichas/foto')
  await r.capturar('c01-foto-vacia')
  await page.getByLabel('Elegir una foto o tomarla').setInputFiles({ name: 'prenda.png', mimeType: 'image/png', buffer: foto() })
  await expect(page.locator('.foto-muestras li')).toHaveCount(2)
  await r.capturar('c02-foto-cargada')
  await page.getByLabel('Confirmo que en la imagen no aparece ninguna clienta ni su cara.').check()
  await page.getByRole('button', { name: 'Analizar con IA' }).click()
  await expect(page.getByRole('heading', { name: 'Lo que propone la IA' })).toBeVisible()
  await r.capturar('c03-foto-sugerencias')
  await page.getByRole('button', { description: /^Diseño parecido del catálogo/ }).click()
  const ventana = page.getByRole('dialog', { name: 'Elige el diseño más parecido a tu foto' })
  await expect(ventana).toBeVisible()
  await ventana.evaluate((el) => Promise.all(el.getAnimations().map((x) => x.finished)))
  await r.capturar('c04-dialogo-disenos')
  await page.keyboard.press('Escape')

  await page.goto('/#/clientas')
  await r.capturar('c05-clientas-vacia')
  await page.getByRole('button', { name: 'Nueva clienta' }).click()
  const ficha = page.locator('.clienta')
  await r.capturar('c06-clienta-nueva')
  await ficha.getByLabel('Nombre').fill('Rosa Pérez')
  await ficha.getByLabel(/^2\s*Contorno de cintura/).fill('900')
  await ficha.getByRole('button', { name: 'Guardar clienta' }).click()
  await expect(ficha.getByRole('alert')).toBeVisible()
  await r.capturar('c07-clienta-error-medida')
  await ficha.getByLabel(/^2\s*Contorno de cintura/).fill('76')
  await ficha.getByLabel(/^1\s*Contorno de pecho/).fill('96,5')
  await ficha.getByRole('button', { name: 'Guardar clienta' }).click()
  await expect(ficha.getByText('Clienta guardada.')).toBeVisible()
  await r.capturar('c08-clienta-guardada')
  r.guardar()
})

test('d: carga y errores', async ({ page }, info) => {
  const r = new Recorrido(page, info, 'd')
  await sesion(page, info, 'd', true)
  // Lista de fichas lenta y luego caída.
  await page.route('**/api/sheets', async (route) => {
    if (route.request().method() === 'GET') await new Promise((ok) => setTimeout(ok, 6000))
    await route.continue().catch(() => undefined)
  })
  await page.goto('/#/fichas')
  await page.waitForTimeout(800)
  await r.capturar('d01-mis-fichas-cargando', undefined, false)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await page.goto('/#/clientas')
  await page.route('**/api/sheets', (route) => (route.request().method() === 'GET' ? route.fulfill({ status: 500, body: 'error' }) : route.continue()))
  await page.goto('/#/fichas')
  // Página nueva: si no, la lista puede venir de la petición lenta de antes y no del error.
  await page.reload()
  await expect(page.getByRole('alert')).toBeVisible()
  await r.capturar('d02-mis-fichas-error')
  await page.unroute('**/api/sheets')

  await page.goto('/#/fichas/no-existe')
  await page.waitForTimeout(1500)
  await r.capturar('d03-ficha-que-no-existe')

  // Guardado que falla.
  await page.goto('/#/fichas')
  await page.getByRole('button', { name: 'Nueva ficha' }).click()
  await expect(guardado(page)).toBeVisible({ timeout: 20_000 })
  await page.route('**/api/sheets/*', (route) => (route.request().method() === 'PUT' ? route.fulfill({ status: 500, body: 'error' }) : route.continue()))
  await page.getByLabel('Descripción', { exact: true }).fill('Blusa de lino')
  await page.waitForTimeout(3000)
  await r.capturar('d04-editor-no-guardo')
  await page.unroute('**/api/sheets/*')

  // IA sin configurar.
  await page.route('**/api/ai/foto', (route) => route.fulfill({ status: 503, json: { error: 'ai_not_configured' } }))
  await page.goto('/#/fichas/foto')
  await page.getByLabel('Elegir una foto o tomarla').setInputFiles({ name: 'prenda.png', mimeType: 'image/png', buffer: foto() })
  await page.getByLabel('Confirmo que en la imagen no aparece ninguna clienta ni su cara.').check()
  await page.getByRole('button', { name: 'Analizar con IA' }).click()
  await page.waitForTimeout(1500)
  await r.capturar('d05-foto-ia-no-disponible')
  r.guardar()
})
