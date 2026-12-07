// Plano vivo (3c): la ficha creada desde el vestido de baño trae los números en el plano; se mueven,
// se agrega una lupa y el PNG que va al Excel sale compuesto (1600 × 1280, la proporción de E7:L7).
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import JSZip from 'jszip'

test('plano con números que se mueven y una lupa, compuesto en el Excel', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `plano-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)
  await page.request.put('/api/brand', { data: { nombre: 'Taller Plano', responsable: 'Ana', coleccion: 'Verano', tallas: ['S', 'M'], colores: ['Negro'] } })

  await page.goto('/#/catalogo/vestido-bano-enterizo/ficha')
  const crear = page.getByRole('button', { name: 'Crear ficha con este diseño' })
  await expect(crear).toBeEnabled({ timeout: 20_000 })
  await crear.click()
  await expect(page.getByRole('heading', { name: 'Ficha VB-001' })).toBeVisible({ timeout: 20_000 })

  const id = /#\/fichas\/([^/]+)/.exec(page.url())![1]
  const plano = async () => Buffer.from(await (await page.request.get(`/api/sheets/${id}/images/plano`)).body()).toString('base64')
  const inicial = await plano()

  // El medidor dice cuánto falta y lleva al campo; la hoja A4 también.
  await expect(page.getByRole('heading', { name: /^Tu ficha está al \d+ %$/ })).toBeVisible()
  await expect(page.locator('.medidor-ficha').getByRole('button', { name: 'Ficha No.' })).toBeHidden() // 3e: ya viene
  await page.locator('.medidor-ficha').getByRole('button', { name: 'Cantidades por talla' }).click()
  await expect(page.getByLabel('Cantidad S', { exact: true })).toBeFocused()
  await page.getByLabel('Cantidad S', { exact: true }).fill('10')
  await page.getByLabel('Cantidad M', { exact: true }).fill('14')
  await expect(page.locator('.medidor-ficha').getByRole('button', { name: 'Cantidades por talla' })).toBeHidden()
  if (!(await page.locator('.hoja-plegable').evaluate((d: HTMLDetailsElement) => d.open))) await page.getByText('Así va la hoja').click()
  await page.getByRole('button', { name: 'Ver la hoja en grande' }).click()
  const hoja = page.getByRole('dialog', { name: 'Vista previa de la hoja' })
  await hoja.getByRole('button', { name: 'FICHA No. VB-001' }).click()
  await expect(hoja).toBeHidden()

  // Los números del plano paramétrico ya están puestos sobre el dibujo.
  const uno = page.getByRole('button', { name: /^Número 1, Escote redondo/ })
  await expect(uno).toBeVisible()
  await expect(page.getByRole('button', { name: 'Quitar el número 1 del plano' })).toHaveAttribute('aria-pressed', 'true')

  // Mover el número 1 con el puntero y el 2 con el teclado.
  const antes = await uno.boundingBox()
  await uno.hover()
  await page.mouse.down()
  await page.mouse.move(antes!.x + 60, antes!.y + 40, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await uno.boundingBox())!.x).toBeGreaterThan(antes!.x + 30)
  await page.getByRole('button', { name: /^Número 2,/ }).press('Shift+ArrowDown')

  // Quitar un número desde la lista.
  await page.getByRole('button', { name: 'Quitar el número 3 del plano' }).click()
  await expect(page.getByRole('button', { name: 'Poner el número 3 en el plano' })).toHaveAttribute('aria-pressed', 'false')

  // Una lupa con su texto.
  await page.getByRole('button', { name: 'Agregar lupa A' }).click()
  await page.getByLabel('Detalle A').fill('Pespunte en zigzag a 0,5 cm del borde')
  await expect(page.getByRole('button', { name: /^Lupa A/ })).toBeVisible()

  // El plano se rearma solo (con el último cambio: la lupa con su texto).
  await expect.poll(plano, { timeout: 15_000 }).not.toBe(inicial)
  await expect(page.getByText('Actualizando el plano…')).toBeHidden({ timeout: 15_000 })
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible()
  await page.screenshot({ path: `test-results/plano-${info.project.name}.png`, fullPage: true })

  const [x] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar Excel' }).click()])
  const zip = await JSZip.loadAsync(readFileSync(await x.path()))
  const media = zip.file(/xl\/media\//)
  expect(media).toHaveLength(2) // el plano compuesto y la paleta de la variante negra; el dibujo base no va al Excel
  const tamanos = await Promise.all(media.map(async (f) => {
    const png = await f.async('uint8array')
    const dv = new DataView(png.buffer, png.byteOffset)
    return { png, tamano: [dv.getUint32(16), dv.getUint32(20)] }
  }))
  expect(tamanos.map((x) => x.tamano).sort((a, b) => b[0]! - a[0]!)).toEqual([[1600, 1280], [1400, 640]])
  writeFileSync(`test-results/plano-excel-${info.project.name}.png`, tamanos.find((x) => x.tamano[0] === 1600)!.png)
  expect(errors).toEqual([])
})
