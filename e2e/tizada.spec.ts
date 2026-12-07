// Tizada (4a): en el molde, las piezas sobre la tela con su largo y aprovechamiento; se mueven con el teclado y se
// descargan a escala 1:1. En la ficha del vestido de baño, el consumo medido con la tizada reemplaza la estimación.
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { parte } from './ayuda.ts'

test('tizada en el molde y en la ficha', async ({ page, context }, info) => {
  test.setTimeout(120_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `tizada-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)
  await page.request.put('/api/brand', { data: { nombre: 'Taller Tizada', responsable: 'Ana', coleccion: 'Verano', tallas: ['S', 'M', 'L'], colores: ['Negro'] } })

  await page.goto('/#/catalogo/aaron/molde')
  await page.getByRole('tab', { name: 'Tizada' }).click()
  const tizada = page.locator('.tizada')
  await expect(tizada.getByText('Tela por prenda')).toBeVisible({ timeout: 20_000 })
  const piezas = tizada.getByRole('button', { name: /arrástrala o muévela/ })
  await expect(piezas).toHaveCount(5)
  await expect(tizada.locator('.tizada-cifras dd').first()).toHaveText(/^\d,\d\d m$/)

  // Doblada: las piezas al doblez van contra el doblez; los ribetes salen dobles (4 piezas en la mesa).
  await tizada.getByRole('radio', { name: 'Doblada a lo largo' }).check()
  await expect(piezas).toHaveCount(4, { timeout: 20_000 })
  await tizada.getByRole('radio', { name: 'Abierta' }).check()
  await expect(piezas).toHaveCount(5, { timeout: 20_000 })

  // Con el teclado: una pieza no se sale de la tela (avisa) y un ribete se gira con la R; luego se acomodan solas otra vez.
  const espalda = tizada.getByRole('button', { name: /^Espalda \(M\)/ })
  await espalda.focus()
  await espalda.press('ArrowLeft')
  await espalda.press('ArrowLeft')
  await expect(tizada.getByText(/no cabe ahí/)).toBeVisible()
  const ribete = tizada.getByRole('button', { name: /^Ribete de punto de la abertura del cuello \(M\)/ })
  await ribete.focus()
  await ribete.press('r')
  const reacomodar = tizada.getByRole('button', { name: 'Volver a acomodar solas' })
  await expect(reacomodar).toBeEnabled()
  await reacomodar.click()
  await expect(reacomodar).toBeDisabled()

  const [descarga] = await Promise.all([page.waitForEvent('download'), tizada.getByRole('button', { name: /Descargar tizada/ }).click()])
  expect(descarga.suggestedFilename()).toBe('aaron-tizada-150cm.svg')
  const svg = readFileSync((await descarga.path())!, 'utf8')
  expect(svg).toMatch(/^<svg [^>]*width="\d+(\.\d+)?mm" height="1500mm"/)

  // En la ficha: el consumo de la tela principal sale de la tizada.
  await page.goto('/#/catalogo/vestido-bano-enterizo/ficha')
  const crear = page.getByRole('button', { name: 'Crear ficha con este diseño' })
  await expect(crear).toBeEnabled({ timeout: 20_000 })
  await crear.click()
  await expect(page.getByRole('heading', { name: /^Ficha VB-\d+$/ })).toBeVisible({ timeout: 20_000 })

  await parte(page, 'Corte y costos')
  const hojas = page.getByRole('region', { name: 'Materiales, procesos y costos' })
  await hojas.getByRole('button', { name: 'Medir el consumo con la tizada' }).click()
  const enFicha = hojas.locator('.tizada')
  await expect(enFicha.getByText('Tela por prenda')).toBeVisible({ timeout: 30_000 })
  await expect(enFicha.getByRole('button', { name: /\(S\): arrástrala/ }).first()).toBeVisible()
  await expect(enFicha.getByRole('button', { name: /\(L\): arrástrala/ }).first()).toBeVisible()
  const porPrenda = (await enFicha.locator('.tizada-cifras dd').nth(1).textContent())!.replace(' m', '')
  await enFicha.getByRole('button', { name: 'Usar este consumo en la ficha' }).click()
  await expect(hojas.getByText('Listo: el consumo de la tizada quedó en la ficha.')).toBeVisible()
  await expect(hojas.getByText('de la tizada').first()).toBeVisible()
  const metros = await hojas.getByLabel(/^Metros de /).first().inputValue()
  expect(Number(metros.replace(',', '.'))).toBe(Number(porPrenda.replace(',', '.')))
  expect(errors).toEqual([])
})
