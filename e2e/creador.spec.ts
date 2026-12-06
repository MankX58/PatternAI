// Creador de faldas y vestidos (4d): las opciones cambian el molde, el plano y la ficha que se crea.
import { expect, test, type Page } from '@playwright/test'

/**
 * Marca una opción y espera a que quede marcada. Primero la centra a mano: el panel de opciones es fijo y con su
 * propio scroll, y el scroll de Playwright mueve la página y deja el clic en otro elemento.
 */
const elegir = async (page: Page, grupo: string, opcion: string) => {
  const radio = page.getByRole('group', { name: grupo, exact: true }).getByRole('radio', { name: opcion, exact: true })
  await radio.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await radio.click()
  await expect(radio).toBeChecked()
}

const papel = async (page: Page) => {
  const t = await page.getByText(/El molde ocupa/).textContent()
  const [, a, b] = /(\d+) × (\d+)/.exec(t ?? '') ?? []
  return { ancho: Number(a), alto: Number(b) }
}

test('falda: el estilo y el largo cambian el molde; con elástico no hay cierre', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/catalogo/falda-creador/molde')
  await expect(page.getByRole('img', { name: /^Molde de Falda a tu medida/ })).toBeVisible({ timeout: 20_000 })
  const antes = await papel(page)
  await elegir(page, 'Largo', 'Al tobillo')
  await expect.poll(() => papel(page).then((p) => p.alto)).toBeGreaterThan(antes.alto)
  await elegir(page, 'Estilo', 'Circular')
  await expect.poll(() => papel(page).then((p) => p.ancho)).toBeGreaterThan(antes.ancho)
  await expect(page.getByRole('group', { name: 'Cierre' })).toBeVisible()
  await elegir(page, 'Cintura', 'Elástico')
  await expect(page.getByRole('group', { name: 'Cierre' })).toHaveCount(0)

  // Las mismas opciones en el plano.
  await page.getByRole('link', { name: 'Ficha y plano' }).click()
  await expect(page.getByRole('group', { name: 'Cintura' }).getByRole('radio', { name: 'Elástico' })).toBeChecked()
  // En el celular la leyenda del plano va plegada: basta con que esté.
  await expect(page.getByText('Cintura con elástico.')).toBeAttached()
  await expect(page.getByText(/Ruedo angosto, al tobillo/)).toBeAttached()
  await expect(page.getByRole('group', { name: 'Cierre' })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('vestido: sin manga y corte imperio llegan a la ficha', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `e2e-creador-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)

  await page.goto('/#/catalogo/vestido-creador/ficha')
  await elegir(page, 'Manga', 'Sin manga')
  await elegir(page, 'Unión de la falda', 'Corte imperio')
  await expect(page.getByText('Sin mangas.')).toBeAttached()
  await expect(page.getByText('Corte imperio.')).toBeAttached()
  const crear = page.getByRole('button', { name: 'Crear ficha con este diseño' })
  await expect(crear).toBeEnabled({ timeout: 20_000 })
  await crear.click()
  await page.getByLabel('Marca', { exact: true }).fill('Taller E2E')
  await page.getByLabel('Responsable', { exact: true }).fill('Ana')
  await page.getByLabel('Colección', { exact: true }).fill('Verano 2027')
  await page.getByRole('button', { name: 'Guardar y crear la ficha' }).click()

  await expect(page.getByRole('heading', { name: 'Ficha VE-001' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel(/^Descripción/)).toHaveValue(/Manga: Sin manga; Unión de la falda: Corte imperio/)
  await expect(page.getByLabel('Parte', { exact: true }).first()).toHaveValue('Escote redondo')
  const corte = page.getByRole('region', { name: 'Corte y medidas' })
  await expect(corte.getByRole('row', { name: /Delantero del cuerpo/ })).toBeVisible()
  await expect(corte.getByRole('row', { name: /Sesgo/ })).toBeVisible()
  await expect(corte.getByRole('row', { name: /^Manga/ })).toHaveCount(0)
  await expect(page.getByRole('img', { name: 'Dibujo base del plano' })).toBeVisible()
  expect(errors).toEqual([])
})
