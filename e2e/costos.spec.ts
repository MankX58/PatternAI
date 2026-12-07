// Materiales, procesos y costos (3g–3h): Mis costos una vez, y la ficha del catálogo sale costeada con esos datos.
// Las operaciones sin puntada, largo o minutos se completan con la plantilla.
import { expect, test } from '@playwright/test'
import { descargar, guardado, parte } from './ayuda.ts'
import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { nuevaFicha } from '../shared/schemas/ficha.ts'

test('Mis costos: nómina, gastos y un precio propio que usa la ficha nueva', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `e2e-costos-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)

  await page.goto('/#/mis-costos')
  // UI_AUDIT CO-01: tres pasos a la vista; lo del contador, plegado.
  await expect(page.getByRole('radio', { name: 'Exonerado (art. 114-1 ET)' })).toBeHidden()
  await page.getByText('Opciones del contador').click()
  await page.getByRole('radio', { name: 'Exonerado (art. 114-1 ET)' }).check()
  await expect(page.getByText('Un minuto de costura te cuesta $ 219,6.')).toBeVisible()
  await page.getByLabel('Arriendo').fill('1500000')
  await page.getByText('Telas (18)').click()
  await page.getByLabel('Tu precio de Licra de baño (nylon y elastano)').fill('30000')
  await page.getByLabel('Proveedor de Licra de baño (nylon y elastano)').fill('Proveedor del barrio')
  await expect(page.getByText('Telas (18)')).toContainText('1 con tu precio')
  await page.getByRole('button', { name: 'De dónde sale el precio de Licra de baño (nylon y elastano)' }).click()
  await expect(page.locator('.ayuda-pop:popover-open')).toContainText(/Consultado el .+ en /)
  await page.keyboard.press('Escape')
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
  await parte(page, 'Corte y costos')
  const hojas = page.getByRole('region', { name: 'Materiales, procesos y costos' })
  const material = (precio: string) => (doc.consumo as { material: string; precio: string }[]).find((c) => c.precio === precio)!.material
  await expect(hojas.getByLabel(`Precio de ${material('licra-bano')}`)).toHaveValue('30000')
  await hojas.getByLabel(`Precio de ${material('forro-bano')}`).fill('15000')
  // Quitar un avío se puede deshacer (UI_AUDIT G-08).
  const bolsa = hojas.getByRole('button', { name: 'Quitar Bolsa de empaque' })
  await bolsa.click()
  await expect(bolsa).toHaveCount(0)
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(bolsa).toHaveCount(1)
  await hojas.getByRole('tab', { name: 'Procesos' }).click()
  await expect(hojas.getByText(/^38,5 minutos por prenda/)).toBeVisible()
  await hojas.getByLabel('Agregar estampado, bordado u otro…').selectOption({ label: 'Estampado DTF' })
  await expect(hojas.getByLabel('Proceso 1')).toHaveValue('Estampado DTF')
  await hojas.getByRole('tab', { name: 'Costos' }).click()
  await expect(hojas.getByRole('row', { name: /^Costo por prenda/ })).toBeVisible()
  await expect(hojas.getByText(/prendas al mes para cubrir/)).toBeVisible()
  await hojas.getByLabel('Minutos de corte por prenda').fill('10')
  await expect(guardado(page)).toBeVisible()

  const enBd = (await (await page.request.get(`/api/sheets/${id}`)).json()).doc
  expect(enBd.costeo.precios['forro-bano']).toEqual({ valor: 15000, origen: 'usuaria' })
  expect(enBd.costeo.corteMinutos).toBe(10)
  expect(enBd.procesos).toEqual([{ nombre: 'Estampado DTF', cantidad: 1, precio: 'dtf' }])

  const download = await descargar(page, 'Excel')
  const zip = await JSZip.loadAsync(readFileSync(await download.path()))
  const libro = await zip.file('xl/workbook.xml')!.async('string')
  expect([...libro.matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => m[1])).toEqual(['Hoja1', 'Corte y medidas', 'Materiales', 'Procesos', 'Costos'])
  const hojasXml = await Promise.all(zip.file(/xl\/worksheets\/sheet\d+\.xml$/).map((f) => f.async('string')))
  expect(hojasXml.join('')).toContain('Estampado DTF')
  expect(hojasXml.join('')).toMatch(/<f>Materiales!E\d+<\/f>/)
  expect(errors).toEqual([])
})

test('ficha de antes de la 3f: las operaciones se completan con la plantilla y lo nuevo se estima', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `e2e-operaciones-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)
  // Ropa interior (panty Uma) con las operaciones como venían antes: solo nombre y máquina, y una propia.
  const doc = nuevaFicha()
  doc.meta = { ...doc.meta, ficha: 'RI-001', tipoPrenda: 'Ropa interior' }
  doc.origen = { preset: 'uma', nombre: 'Panty Uma', talla: 'M', linea: 'dama', opciones: {} }
  doc.operaciones = [
    ...['Pegar refuerzo de entrepierna:fileteadora', 'Cerrar un costado:fileteadora', 'Pegar resorte de piernas:zigzag', 'Pegar resorte de pretina:zigzag', 'Cerrar el otro costado:fileteadora', 'Presillar costados:presilladora', 'Revisar, despitar y empacar:manual'].map((x) => {
      const [operacion, maquina] = x.split(':') as [string, 'manual']
      return { operacion, maquina }
    }),
    { operacion: 'Pegar encaje decorativo', maquina: 'zigzag' },
  ]
  doc.procedencia = { operaciones: 'plantilla' }
  const { id } = await (await page.request.post('/api/sheets', { data: { doc } })).json()

  await page.goto(`/#/fichas/${id}`)
  await parte(page, 'Corte y costos')
  const hojas = page.getByRole('region', { name: 'Materiales, procesos y costos' })
  await hojas.getByRole('tab', { name: 'Procesos' }).click()
  await expect(hojas.getByText(/^4,2 minutos por prenda/)).toBeVisible()
  await expect(hojas.getByLabel('Puntada de la operación 1')).toHaveValue('514')
  await expect(hojas.getByLabel('Largo de costura de la operación 3')).toHaveValue('110')
  await expect(hojas.getByText('A 1 operación le falta el largo o los minutos.')).toBeVisible()
  await hojas.getByRole('button', { name: 'Estimar con lo típico de esa máquina' }).click()
  await expect(hojas.getByText(/^5,25 minutos por prenda/)).toBeVisible()
  await expect(hojas.getByText('A 1 operación le falta el largo o los minutos.')).toBeHidden()
  await expect(guardado(page)).toBeVisible()

  const enBd = (await (await page.request.get(`/api/sheets/${id}`)).json()).doc
  expect(enBd.operaciones[2]).toEqual({ operacion: 'Pegar resorte de piernas', maquina: 'zigzag', puntada: '304', largoCm: 110, minutos: 1.2 })
  expect(enBd.operaciones[7]).toMatchObject({ puntada: '304', largoCm: 90, minutos: 1.05 })

  const download = await descargar(page, 'Excel')
  const zip = await JSZip.loadAsync(readFileSync(await download.path()))
  const hojasXml = await Promise.all(zip.file(/xl\/worksheets\/sheet\d+\.xml$/).map((f) => f.async('string')))
  const procesos = hojasXml.find((x) => x.includes('Operaciones en orden')) ?? ''
  expect(procesos).toContain('Pegar refuerzo de entrepierna')
  expect(procesos).toContain('—')
  expect(procesos).toMatch(/<v>5\.25<\/v>/)
  expect(errors).toEqual([])
})
