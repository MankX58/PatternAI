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
  await page.getByRole('combobox', { name: 'Talla', exact: true }).selectOption('dama-3XL')
  await expect.poll(() => papel(page).then((p) => p.ancho)).toBeGreaterThan(antes.ancho)

  // Opción en español: más largo.
  const conTalla = await papel(page)
  await page.locator('summary', { hasText: 'Estilo' }).click()
  await page.getByLabel(/Largo adicional/).fill('0.4')
  await expect.poll(() => papel(page).then((p) => p.alto)).toBeGreaterThan(conTalla.alto)

  // Medida propia: el resumen lo cuenta y se puede volver a la talla.
  await page.getByText('Medidas', { exact: true }).click()
  await page.getByLabel(/Contorno de pecho/).fill('120')
  await expect(page.getByText('Medidas (1 cambiada)')).toBeVisible()
  await page.getByRole('button', { name: 'Volver a las medidas de la talla' }).click()
  await expect(page.getByText('Medidas', { exact: true })).toBeVisible()

  // Sin margen de costura cambia el dibujo.
  const src = await molde.getAttribute('src')
  await page.getByLabel('Incluir margen de costura').uncheck()
  await expect.poll(() => molde.getAttribute('src')).not.toBe(src)

  await page.getByRole('link', { name: 'Ficha y plano' }).click()
  await expect(page.getByRole('img', { name: /Dibujo plano/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('el vestido de baño propio abre en la ficha y avisa que el molde llega después', async ({ page }) => {
  await page.goto('/#/catalogo/vestido-bano-enterizo')
  await expect(page.getByRole('link', { name: 'Ficha y plano' })).toHaveAttribute('aria-current', 'page')
  await page.getByRole('link', { name: 'Molde', exact: true }).click()
  await expect(page.getByText(/El patrón por medidas llega más adelante/)).toBeVisible()
})

test('imprimir a escala en carta o A4, descargar el SVG y superponer tallas', async ({ page }) => {
  // El diálogo de impresión no se puede manejar desde la prueba: se registra la llamada en cada frame.
  await page.addInitScript(() => {
    window.print = () => { (window.top as Window & { __impreso?: number }).__impreso = ((window.top as Window & { __impreso?: number }).__impreso ?? 0) + 1 }
  })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/catalogo/aaron')
  await expect(page.getByRole('img', { name: /^Molde de/ })).toBeVisible()

  await page.getByLabel('Papel').selectOption('a4')
  await expect(page.getByText(/Se imprime en \d+ hojas/)).toBeVisible()
  const hojas = Number(/(\d+) hojas/.exec((await page.getByText(/Se imprime en/).textContent()) ?? '')?.[1])
  await page.getByRole('button', { name: 'Imprimir a escala real' }).click()
  await expect.poll(() => page.evaluate(() => (window as Window & { __impreso?: number }).__impreso)).toBe(1)
  const doc = page.frameLocator('iframe.impresion')
  await expect(doc.locator('[data-hoja]')).toHaveCount(hojas)
  await expect(doc.locator('.prueba')).toHaveText('Este cuadro debe medir 5 × 5 cm') // el iframe es invisible: solo sirve para imprimir
  // El cuadro de prueba mide 5 cm en el documento (50 mm a 96 ppp = 189 px).
  const lado = await doc.locator('.prueba').evaluate((el) => el.getBoundingClientRect().width)
  expect(Math.abs(lado - (50 * 96) / 25.4)).toBeLessThan(1)

  const descarga = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Descargar SVG (tamaño real)' }).click()
  const archivo = await descarga
  expect(archivo.suggestedFilename()).toBe('aaron-M.svg')
  const svg = await (await archivo.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'))
  expect(svg).toMatch(/width="[\d.]+mm"/)

  await page.getByLabel('Superponer varias tallas').check()
  await page.getByRole('group', { name: 'Tallas que se superponen' }).getByLabel('S', { exact: true }).check()
  await page.getByRole('group', { name: 'Tallas que se superponen' }).getByLabel('XL', { exact: true }).check()
  await expect(page.getByRole('list', { name: 'Colores de las tallas' }).getByRole('listitem')).toHaveText(['M', 'S', 'XL'])
  await expect(page.getByRole('link', { name: 'Descargar SVG (tamaño real)' })).toHaveAttribute('download', 'aaron-M-S-XL.svg')
  expect(errors).toEqual([])
})
