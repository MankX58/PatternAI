// Materiales, procesos y costos (3g–3h): Mis costos una vez, y la ficha del catálogo sale costeada con esos datos.
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import JSZip from 'jszip'

test('Mis costos: nómina, gastos y un precio propio que usa la ficha nueva', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `e2e-costos-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)

  await page.goto('/#/mis-costos')
  await page.getByLabel('Nombre de la marca').fill('Taller Costos')
  await page.getByRole('radio', { name: 'Exonerado (art. 114-1 ET)' }).check()
  await expect(page.getByText('Un minuto de operaria te cuesta $ 219,6.')).toBeVisible()
  await page.getByLabel('Arriendo').fill('1500000')
  await page.getByText('Telas (18)').click()
  await page.getByLabel('Tu precio de Licra de baño (nylon y elastano)').fill('30000')
  await page.getByLabel('Proveedor de Licra de baño (nylon y elastano)').fill('Proveedor del barrio')
  await page.getByRole('button', { name: 'Guardar mis costos' }).click()
  await expect(page.getByText('Guardado.')).toBeVisible()

  await page.goto('/#/catalogo/vestido-bano-enterizo/ficha')
  const crear = page.getByRole('button', { name: 'Crear ficha con este diseño' })
  await expect(crear).toBeEnabled({ timeout: 20_000 })
  await crear.click()
  await expect(page.getByRole('heading', { name: 'Ficha VB-001' })).toBeVisible({ timeout: 20_000 })

  const id = new URL(page.url()).hash.split('/')[2]
  const { doc } = await (await page.request.get(`/api/sheets/${id}`)).json()
  expect(doc.costeo.precios['licra-bano']).toEqual({ valor: 30000, origen: 'marca', proveedor: 'Proveedor del barrio' })
  expect(doc.costeo.precios['forro-bano']).toMatchObject({ valor: null, origen: 'tabla' })
  expect(doc.costeo.parametros).toMatchObject({ fijosMes: 1500000, eficiencia: 0.8, mayorista: 2, detal: 3 })
  expect(doc.costeo.parametros.minuto).toBeCloseTo(219.56, 1)

  // 3h: las tres pestañas en el editor.
  const hojas = page.getByRole('region', { name: 'Materiales, procesos y costos' })
  const material = (precio: string) => (doc.consumo as { material: string; precio: string }[]).find((c) => c.precio === precio)!.material
  await expect(hojas.getByLabel(`Precio de ${material('licra-bano')}`)).toHaveValue('30000')
  await hojas.getByLabel(`Precio de ${material('forro-bano')}`).fill('15000')
  await hojas.getByRole('tab', { name: 'Procesos' }).click()
  await expect(hojas.getByText(/^38,5 minutos por prenda/)).toBeVisible()
  await hojas.getByLabel('Agregar estampado, bordado u otro…').selectOption({ label: 'Estampado DTF' })
  await expect(hojas.getByLabel('Proceso 1')).toHaveValue('Estampado DTF')
  await hojas.getByRole('tab', { name: 'Costos' }).click()
  await expect(hojas.getByRole('row', { name: /^Costo por prenda/ })).toBeVisible()
  await expect(hojas.getByText(/prendas al mes para cubrir/)).toBeVisible()
  await hojas.getByLabel('Minutos de corte por prenda').fill('10')
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible()

  const guardado = (await (await page.request.get(`/api/sheets/${id}`)).json()).doc
  expect(guardado.costeo.precios['forro-bano']).toEqual({ valor: 15000, origen: 'usuaria' })
  expect(guardado.costeo.corteMinutos).toBe(10)
  expect(guardado.procesos).toEqual([{ nombre: 'Estampado DTF', cantidad: 1, precio: 'dtf' }])

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar Excel' }).click()])
  const zip = await JSZip.loadAsync(readFileSync(await download.path()))
  const libro = await zip.file('xl/workbook.xml')!.async('string')
  expect([...libro.matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => m[1])).toEqual(['Hoja1', 'Corte y medidas', 'Materiales', 'Procesos', 'Costos'])
  const hojasXml = await Promise.all(zip.file(/xl\/worksheets\/sheet\d+\.xml$/).map((f) => f.async('string')))
  expect(hojasXml.join('')).toContain('Estampado DTF')
  expect(hojasXml.join('')).toMatch(/<f>Materiales!E\d+<\/f>/)
  expect(errors).toEqual([])
})
