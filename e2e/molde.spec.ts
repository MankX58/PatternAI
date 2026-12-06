// Molde en pantalla: talla de muestra, medidas propias, opciones en español y margen de costura.
import { expect, test, type Page } from '@playwright/test'

const papel = async (page: Page) => {
  const t = await page.getByText(/El molde ocupa/).textContent()
  const [, a, b] = /(\d+) × (\d+)/.exec(t ?? '') ?? []
  return { ancho: Number(a), alto: Number(b) }
}

test('ver y ajustar el molde de un preset', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/catalogo/aaron')
  await expect(page.getByRole('link', { name: 'Molde', exact: true })).toHaveAttribute('aria-current', 'page')
  const molde = page.getByRole('img', { name: 'Molde de Camiseta esqueleto Aaron con todas sus piezas' })
  await expect(molde).toBeVisible()
  await expect.poll(() => molde.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByText(/El molde ocupa/)).toBeVisible()
  const antes = await papel(page)

  // Talla más grande → molde más grande.
  await page.getByRole('radio', { name: '3XL', exact: true }).check()
  await expect.poll(() => papel(page).then((p) => p.ancho)).toBeGreaterThan(antes.ancho)

  // Opción en español: más largo.
  const conTalla = await papel(page)
  await page.locator('summary', { hasText: 'Estilo' }).click()
  await page.getByLabel(/Largo adicional/).fill('0.4')
  await expect.poll(() => papel(page).then((p) => p.alto)).toBeGreaterThan(conTalla.alto)

  // Medida propia: el resumen lo cuenta y se puede volver a la talla.
  await page.getByText('Usar medidas de una clienta', { exact: true }).click()
  await page.getByLabel(/Contorno de pecho/).fill('120')
  await expect(page.locator('summary', { hasText: 'Medidas de clienta (1 cambiada)' })).toBeVisible()
  await page.getByRole('button', { name: 'Volver a las medidas de la talla' }).click()
  await expect(page.getByText('Usar medidas de una clienta', { exact: true })).toBeVisible()

  // Sin margen de costura cambia el dibujo.
  const src = await molde.getAttribute('src')
  await page.getByRole('radio', { name: 'Sin margen' }).check()
  await expect.poll(() => molde.getAttribute('src')).not.toBe(src)

  await page.getByRole('link', { name: 'Ficha y plano' }).click()
  await expect(page.getByRole('img', { name: /Dibujo plano/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('vestido de baño propio: talla, escote, PDF en carta y paso a paso', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('vestido de baño')
  await page.locator('.preset', { hasText: 'Vestido de baño enterizo clásico' }).click()
  await expect(page.getByRole('link', { name: 'Molde', exact: true })).toHaveAttribute('aria-current', 'page')
  const molde = page.getByRole('img', { name: /^Molde de Vestido de baño enterizo clásico/ })
  await expect(molde).toBeVisible()
  await page.getByRole('radio', { name: 'L', exact: true }).check()

  // El escote cambia el molde.
  const src = await molde.getAttribute('src')
  await page.locator('summary', { hasText: 'Estilo' }).click()
  await page.getByLabel('Escote').selectOption({ label: 'En V' })
  await expect.poll(() => molde.getAttribute('src')).not.toBe(src)
  await expect(page.locator('.piezas-lista')).toContainText('Forro de entrepierna')

  // PDF en carta: la primera hoja trae el cuadro de prueba (lo verifica el test del PDF de Aaron).
  await page.getByRole('radio', { name: /^Carta/ }).check()
  const d = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar PDF para imprimir' }).click()
  expect((await d).suggestedFilename()).toBe('vestido-bano-enterizo-L-carta.pdf')

  await page.getByRole('link', { name: 'Paso a paso', exact: true }).click()
  await expect(page.locator('.corte table')).toContainText('Forro de entrepierna')
  await expect(page.getByText(/Paso a paso escrito para ConfeccIA/)).toBeVisible()
  await expect(page.getByText(/0 de 9 pasos hechos/)).toBeVisible()

  // El plano y la ficha toman las opciones del molde, y al revés.
  await page.getByRole('link', { name: 'Ficha y plano' }).click()
  await expect(page.locator('.especificaciones li').first()).toContainText('Escote en V')
  await page.getByLabel('Tirantes').selectOption('halter')
  await page.getByRole('link', { name: 'Molde', exact: true }).click()
  await page.locator('summary', { hasText: 'Estilo' }).click()
  await expect(page.getByLabel('Escote')).toHaveValue('v')
  await expect(page.getByLabel('Tirantes')).toHaveValue('halter')
  expect(errors).toEqual([])
})

test('PDF por piezas a escala en carta o A4 (y plotter), descargar el SVG y superponer tallas', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/catalogo/aaron')
  await expect(page.getByRole('img', { name: /^Molde de/ })).toBeVisible()

  const bajarPdf = async () => {
    const d = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Descargar PDF para imprimir' }).click()
    const a = await d
    return { nombre: a.suggestedFilename(), pdf: await (await a.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('latin1')) }
  }
  const a4radio = page.getByRole('radio', { name: /^A4/ })
  await a4radio.check()
  const paginas = Number(/(\d+) páginas/.exec((await page.locator('.papeles label', { has: a4radio }).textContent()) ?? '')?.[1])
  const a4 = await bajarPdf()
  expect(a4.nombre).toBe('aaron-M-a4.pdf')
  expect(a4.pdf.startsWith('%PDF-1.4')).toBe(true)
  expect(a4.pdf.match(/\/Type \/Page\b/g)).toHaveLength(paginas)
  // Cada página tiene el tamaño de A4 (vertical u horizontal): la escala la fija el archivo, no el navegador.
  for (const [, w, h] of a4.pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)) expect([w, h].sort()).toEqual(['595.276', '841.89'])

  await page.getByRole('radio', { name: /^Plotter/ }).check()
  await expect(page.getByText(/^1 hoja de \d+ × \d+ cm$/)).toBeVisible()
  const plotter = await bajarPdf()
  expect(plotter.nombre).toBe('aaron-M-plotter.pdf')
  expect(plotter.pdf.match(/\/Type \/Page\b/g)).toHaveLength(1)

  const descarga = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Descargar SVG (tamaño real)' }).click()
  const archivo = await descarga
  expect(archivo.suggestedFilename()).toBe('aaron-M.svg')
  const svg = await (await archivo.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'))
  expect(svg).toMatch(/width="[\d.]+mm"/)

  await page.getByLabel('Ver varias tallas a la vez (escalado)').check()
  await page.getByRole('group', { name: 'Tallas que se superponen' }).getByLabel('S', { exact: true }).check()
  await page.getByRole('group', { name: 'Tallas que se superponen' }).getByLabel('XL', { exact: true }).check()
  await expect(page.getByRole('list', { name: 'Colores de las tallas' }).getByRole('listitem')).toHaveText(['M', 'S', 'XL'])
  await expect(page.getByRole('link', { name: 'Descargar SVG (tamaño real)' })).toHaveAttribute('download', 'aaron-M-S-XL.svg')
  expect(errors).toEqual([])
})
