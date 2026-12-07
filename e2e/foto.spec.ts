// Ficha desde una foto (3d). Gemini se simula con page.route (en CI no hay keys ni se gasta cuota): se revisa que no se
// envíe nada sin la confirmación, que lo propuesto se vea sobre la foto y se pueda quitar, que la ficha salga con las
// sugerencias marcadas como de la IA y que se acepten con un clic. El camino sin IA también arma la ficha.
import { expect, test, type Page } from '@playwright/test'
import { guardado, parte } from './ayuda.ts'
import { Canvas } from '../tests/helpers/png.ts'

/** "Foto" de una prenda: fondo claro, cuerpo azul petróleo y franja coral. */
function foto(): Buffer {
  const c = new Canvas(300, 400, [248, 248, 246])
  c.rect(90, 60, 120, 220, [31, 95, 107])
  c.rect(90, 280, 120, 60, [255, 127, 80])
  return Buffer.from(c.png())
}

const ANALISIS = {
  tipo: 'vestido-de-bano',
  preset: 'vestido-bano-enterizo',
  opciones: { escote: 'v' },
  descripcion: 'Vestido de baño enterizo en lycra, escote en V y franja inferior en contraste.',
  specs: [
    { label: 'Escote', text: 'Elástico de baño doblado hacia adentro con zigzag.', punto: [170, 500] },
    { label: 'Franja', text: 'Unión con fileteadora de 4 hilos.', punto: [720, 500] },
    { label: 'Costados', text: 'Fileteado y pespunte de refuerzo.', punto: [450, 300] },
  ],
  lupas: [{ box_2d: [140, 420, 260, 580], texto: 'Acabado del escote' }],
  tela: 'licra-bano',
  avios: [{ id: 'argollas', cantidad: 2 }],
  procesos: ['dtf'],
  colores: [{ hex: '#1f5f6b', nombre: 'Azul petróleo' }, { hex: '#ff7f50', nombre: 'Coral' }],
}

async function entrar(page: Page, email: string) {
  const r = await page.request.post('/api/test/session', { data: { email } })
  await page.context().addCookies((await r.json()).cookies)
  await page.request.put('/api/brand', { data: { nombre: 'Taller Foto', responsable: 'Ana', coleccion: 'Verano', tallas: ['S', 'M'], colores: [] } })
}

test('ficha desde una foto con sugerencias de la IA', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await entrar(page, `foto-${info.project.name}@example.com`)
  const pedidos: { confirmo: string | null; colores: string | null }[] = []
  await page.route('**/api/ai/foto', async (route) => {
    const h = route.request().headers()
    pedidos.push({ confirmo: h['x-confirmo-prenda'] ?? null, colores: h['x-colores'] ?? null })
    // Los HEX salen de la foto en el navegador; la IA solo los nombra.
    const hex = (h['x-colores'] ?? '').split(',')
    await route.fulfill({ json: { analisis: { ...ANALISIS, colores: hex.map((x, i) => ({ hex: x, nombre: ANALISIS.colores[i]?.nombre ?? '' })) } } })
  })

  await page.goto('/#/fichas')
  await page.getByRole('link', { name: 'Desde una foto' }).click() // sin fichas, desde el estado vacío
  await page.getByLabel('Elegir una foto o tomarla').setInputFiles({ name: 'prenda.png', mimeType: 'image/png', buffer: foto() })
  // Colores sin IA: los dos de la prenda, sin el fondo.
  await expect(page.locator('.foto-muestras li')).toHaveCount(2)

  const analizar = page.getByRole('button', { name: 'Analizar con IA' })
  await expect(analizar).toBeDisabled()
  expect(pedidos).toHaveLength(0)
  await page.getByLabel('Confirmo que en la imagen no aparece ninguna clienta ni su cara.').check()
  await analizar.click()
  await expect(page.getByRole('heading', { name: 'Lo que propone la IA' })).toBeVisible()
  expect(pedidos).toEqual([{ confirmo: 'si', colores: expect.stringMatching(/^#[0-9a-f]{6},#[0-9a-f]{6}$/) }])

  // Las sugerencias se ven sobre la foto; quitar una la saca de la foto.
  await expect(page.locator('.foto-alfiler')).toHaveCount(3)
  await expect(page.locator('.foto-lupa')).toHaveCount(1)
  await page.getByRole('checkbox', { name: /^Costados:/ }).uncheck()
  // Tela, avíos y procesos: elegidos de listas cerradas, con el nombre de la tabla de precios.
  await expect(page.getByRole('checkbox', { name: 'Tela: Licra de baño (nylon y elastano)' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Avío: Argollas y reguladores × 2' })).toBeChecked()
  await page.getByRole('checkbox', { name: 'Proceso externo: Estampado DTF' }).uncheck()
  await expect(page.locator('.foto-alfiler')).toHaveCount(2)
  await expect(page.getByLabel('Tipo de prenda')).toHaveValue('vestido-de-bano')
  // El diseño parecido se elige mirando: la foto al lado de cada diseño del tipo, con su dibujo.
  const elegido = page.getByRole('button', { name: /^Vestido de baño enterizo clásico/, description: /^Diseño parecido del catálogo/ })
  await expect(elegido).toBeVisible()
  await elegido.click()
  const ventana = page.getByRole('dialog', { name: 'Elige el diseño más parecido a tu foto' })
  await expect(ventana).toBeVisible()
  await expect(ventana.getByRole('img', { name: 'Foto de la prenda' })).toBeVisible()
  await expect(ventana.getByRole('radio', { name: /Vestido de baño enterizo clásico/ })).toBeChecked()
  expect(await ventana.locator('.diseno-opcion img').count()).toBeGreaterThan(1)
  await ventana.evaluate((el) => Promise.all(el.getAnimations().map((x) => x.finished)))
  await page.screenshot({ path: `test-results/foto-disenos-${info.project.name}.png` })
  await ventana.getByRole('radio', { name: 'Ninguno' }).click()
  await expect(ventana).toBeHidden()
  await expect(page.getByRole('button', { name: /^Ninguno/, description: /^Diseño parecido del catálogo/ })).toBeVisible()
  await page.getByRole('button', { description: /^Diseño parecido del catálogo/ }).click()
  await ventana.getByRole('radio', { name: /Vestido de baño enterizo clásico/ }).click()
  await expect(ventana).toBeHidden()
  await page.screenshot({ path: `test-results/foto-${info.project.name}.png`, fullPage: true })

  await page.getByRole('button', { name: 'Crear ficha con lo marcado' }).click()
  await expect(page.getByRole('heading', { name: 'Ficha VB-001' })).toBeVisible({ timeout: 20_000 })
  const descripcion = page.locator('#f-meta-descripcion')
  await expect(descripcion).toHaveValue(ANALISIS.descripcion)
  await expect(page.getByText('Lo sugirió la IA, revísalo').first()).toBeVisible()

  // Aceptar con un clic: deja de ser sugerencia.
  const aceptar = page.getByRole('button', { name: 'Aceptar' })
  // Tela y avíos de la IA en la pestaña Materiales, en "Corte y costos".
  await parte(page, 'Corte y costos')
  await expect(page.getByRole('region', { name: 'Materiales, procesos y costos' }).getByRole('button', { name: 'Aceptar' })).toHaveCount(2)
  await parte(page, 'La ficha')
  const antes = await aceptar.count()
  expect(antes).toBeGreaterThanOrEqual(3) // descripción, especificaciones y colores
  await aceptar.first().click()
  await expect(aceptar).toHaveCount(antes - 1)

  const id = /#\/fichas\/([^/]+)/.exec(page.url())![1]
  await expect(guardado(page)).toBeVisible({ timeout: 10_000 })
  const { doc, images } = await (await page.request.get(`/api/sheets/${id}`)).json()
  expect(images).toEqual(expect.arrayContaining(['plano', 'plano.base']))
  expect(doc.specs.map((s: { label: string }) => s.label)).toEqual(['Escote', 'Franja'])
  expect(doc.croquis.callouts).toHaveLength(2)
  expect(doc.croquis.lupas[0].texto).toBe('Acabado del escote')
  expect(doc.variantes[0].base.color).toBe('Azul petróleo')
  expect(doc.origen.preset).toBe('vestido-bano-enterizo')
  expect(doc.procedencia['meta.descripcion']).toBe('usuaria')
  expect(doc.procedencia.specs).toBe('ia')
  expect(doc.avios.at(-1)).toEqual({ nombre: 'Argollas y reguladores', cantidad: 2, unidad: 'un', precio: null })
  expect(doc.procedencia).toMatchObject({ consumo: 'ia', avios: 'ia' })
  expect(doc.procesos).toBeUndefined()
  expect(doc.costeo.precios['avio:Argollas y reguladores']).toMatchObject({ valor: null })
  expect(errors).toEqual([])
})

test('sin IA la ficha sale igual de la foto', async ({ page }, info) => {
  await entrar(page, `foto-sin-ia-${info.project.name}@example.com`)
  let llamadas = 0
  await page.route('**/api/ai/foto', (route) => (llamadas++, route.abort()))
  await page.goto('/#/fichas/foto')
  await page.getByLabel('Elegir una foto o tomarla').setInputFiles({ name: 'prenda.png', mimeType: 'image/png', buffer: foto() })
  await page.getByLabel('Tipo de prenda').selectOption('falda')
  await page.getByRole('button', { name: 'Crear ficha', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Ficha FA-001' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Lo sugirió la IA, revísalo')).toHaveCount(0)
  const id = /#\/fichas\/([^/]+)/.exec(page.url())![1]
  const { doc, images } = await (await page.request.get(`/api/sheets/${id}`)).json()
  expect(images).toEqual(expect.arrayContaining(['plano', 'plano.base']))
  expect(doc.variantes[0].base).toEqual({ color: expect.stringMatching(/.+/), codigo: expect.stringMatching(/^#[0-9A-F]{6}$/), hilo: expect.any(String) }) // el color más parecido (FO-03); el hilo lo pone el editor al abrir
  expect(doc.specs.length).toBeGreaterThan(0)
  expect(llamadas).toBe(0)
})
