// Ajustes de la prueba (4e): el molde cambia en lo pedido, cada ajuste se quita y en un proyecto se guardan con la ficha.
import { expect, test, type Page } from '@playwright/test'

const papel = async (page: Page) => {
  const t = await page.getByText(/El molde ocupa/).textContent()
  const [, a, b] = /(\d+) × (\d+)/.exec(t ?? '') ?? []
  return { ancho: Number(a), alto: Number(b) }
}

/** Marca un radio del panel fijo de pasos (ver `elegir` en creador.spec.ts: el scroll de Playwright no basta). */
const marcar = async (page: Page, nombre: string) => {
  const radio = page.getByRole('radio', { name: nombre, exact: true })
  await radio.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await radio.click()
  await expect(radio).toBeChecked()
}

const alargarDelantero = async (page: Page, cm: string) => {
  await page.getByRole('button', { name: /Ajustar después de la prueba|Ajustes de la prueba/ }).click()
  await page.getByRole('combobox', { name: 'Pieza', exact: true }).selectOption({ label: 'Delantero' })
  await page.getByLabel(/^Cuánto/).fill(cm)
  await page.getByRole('button', { name: 'Aplicar el ajuste' }).click()
}

test('alargar el delantero 3 cm alarga el molde 3 cm; las marcas no; quitar lo deshace', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/catalogo/falda-creador/molde')
  await expect(page.getByRole('img', { name: /^Molde de Falda a tu medida/ })).toBeVisible({ timeout: 20_000 })
  const antes = await papel(page)

  await alargarDelantero(page, '3')
  await expect(page.getByText('Delantero: alargar 3 cm a', { exact: false })).toBeVisible()
  await expect.poll(() => papel(page)).toEqual({ ancho: antes.ancho, alto: antes.alto + 3 })

  await marcar(page, 'Texto')
  await page.getByLabel('Texto en la pieza').fill('Bolsillo aquí')
  await page.getByRole('button', { name: 'Aplicar el ajuste' }).click()
  await expect(page.getByRole('heading', { name: '2 ajustes aplicados' })).toBeVisible()
  await expect.poll(() => papel(page)).toEqual({ ancho: antes.ancho, alto: antes.alto + 3 })

  await page.getByRole('button', { name: /^Quitar: Delantero: alargar/ }).click()
  await expect.poll(() => papel(page)).toEqual(antes)
  await expect(page.getByRole('heading', { name: '1 ajuste aplicado' })).toBeVisible()
  expect(errors).toEqual([])
})

test('en un proyecto los ajustes se guardan con la ficha y vuelven al abrir el molde', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `e2e-ajustes-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)
  await page.request.put('/api/brand', { data: { nombre: 'Taller A', responsable: 'Ana', coleccion: 'Verano', tallas: ['S', 'M', 'L'], colores: ['Negro'] } })

  await page.goto('/#/catalogo/falda-creador/ficha')
  const crear = page.getByRole('button', { name: 'Crear ficha con este diseño' })
  await expect(crear).toBeEnabled({ timeout: 20_000 })
  await crear.click()
  await expect(page.getByRole('heading', { name: 'Proyecto: molde y ficha' })).toBeVisible({ timeout: 20_000 })
  const id = new URL(page.url()).hash.split('/')[2]

  await page.getByRole('link', { name: 'Ajustar el molde' }).click()
  await expect(page.getByRole('img', { name: /^Molde de Falda a tu medida/ })).toBeVisible({ timeout: 20_000 })
  await alargarDelantero(page, '5')
  const guardar = page.getByRole('button', { name: 'Guardar en la ficha' })
  await expect(guardar).toBeEnabled({ timeout: 20_000 })
  await guardar.click()
  await expect(page.getByText(/^Guardado en la ficha a las/)).toBeVisible()
  const { doc } = await (await page.request.get(`/api/sheets/${id}`)).json()
  expect(doc.origen.ajustes).toEqual([expect.objectContaining({ tipo: 'largo', pieza: 'fs-stack-falda-creador.front', mm: 50 })])

  await page.reload()
  await expect(page.getByRole('button', { name: 'Ajustes de la prueba (1)' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/Delantero: alargar 5 cm a/)).toBeVisible()
  expect(errors).toEqual([])
})
