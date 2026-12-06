// Materiales, procesos y costos (3g–3h): Mis costos una vez, y la ficha del catálogo sale costeada con esos datos.
import { expect, test } from '@playwright/test'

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
  expect(errors).toEqual([])
})
