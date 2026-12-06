// Catálogo sin sesión: buscar "vestido de baño", filtrar y abrir un preset con su atribución.
import { expect, test } from '@playwright/test'

test('buscar vestido de baño, filtrar y ver la atribución del preset', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Catálogo de patrones' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(/74 patrones/)

  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('vestido de baño')
  await expect(page.getByRole('status')).toHaveText('5 patrones')
  const onyx = page.locator('.preset', { hasText: 'Enterizo de baño Onyx' })
  await expect(onyx).toContainText('Basado en "Onyx one-piece" de Thrunic, FreeSewing (licencia MIT).')

  // En móvil los filtros arrancan plegados.
  if (await page.getByRole('button', { name: /Mujer/ }).isHidden()) await page.getByText('Filtros', { exact: true }).click()
  await page.getByRole('button', { name: /Mujer/ }).click()
  await expect(page.getByRole('status')).toHaveText('2 patrones')
  await expect(page.locator('.preset').first()).toContainText('Vestido de baño enterizo clásico')
  await page.getByRole('button', { name: 'Quitar filtros' }).click()
  await expect(page.getByRole('status')).toHaveText(/74 patrones/)

  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('vestido de baño')
  await onyx.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Enterizo de baño Onyx' })).toBeVisible()
  await page.getByRole('link', { name: 'Ficha y plano' }).click()
  await expect(page.getByRole('img', { name: /Contorno de las piezas/ })).toBeVisible()
  await expect(page.locator('.lista-medidas').getByText('Contorno de cadera')).toBeVisible() // medidas en español
  await expect(page.getByRole('link', { name: 'Ver el diseño original' })).toHaveAttribute('href', 'https://freesewing.eu/designs/onyx/')
  const img = page.getByRole('img', { name: /Contorno de las piezas/ })
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
  expect(errors).toEqual([])
})

test('el plano del vestido de baño cambia con las opciones y numera las especificaciones', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('vestido de baño')
  await page.locator('.preset').first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Vestido de baño enterizo clásico' })).toBeVisible()
  await page.getByRole('link', { name: 'Ficha y plano' }).click()

  const plano = page.getByRole('img', { name: /Dibujo plano/ })
  const antes = await plano.getAttribute('src')
  const specs = page.locator('.especificaciones li')
  await expect(specs).toHaveCount(7)
  await expect(specs.first()).toContainText('Escote redondo')

  await page.getByRole('group', { name: 'Escote' }).getByRole('radio', { name: 'Corazón' }).check()
  await page.getByRole('group', { name: 'Tirantes' }).getByRole('radio', { name: 'Halter (al cuello)' }).check()
  await expect(specs.first()).toContainText('Escote corazón')
  await expect(specs).toHaveCount(8)
  await expect(specs.last()).toContainText('Amarre en la nuca')
  expect(await plano.getAttribute('src')).not.toBe(antes)
  expect(await plano.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByRole('link', { name: 'Ver el código del diseño' })).toBeVisible()

  // Plantilla del tipo de prenda (2g)
  const plantilla = page.getByRole('region', { name: 'Plantilla de ficha: Vestido de baño' })
  await expect(plantilla.getByText('Licra de baño (poliamida')).toBeVisible()
  await plantilla.getByText('9 operaciones de confección').click()
  await expect(plantilla.getByRole('row', { name: /Cerrar costados/ })).toContainText('Fileteadora')
  expect(errors).toEqual([])
})

test('volver al catálogo deja la búsqueda como estaba y resalta el patrón', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('vestido de baño')
  await page.locator('.preset', { hasText: 'Enterizo de baño Onyx' }).click()
  const volver = page.getByRole('link', { name: /Volver al catálogo/ })
  await expect(volver).toContainText('a «vestido de baño»')
  await volver.click()
  await expect(page.getByRole('searchbox', { name: 'Buscar patrón' })).toHaveValue('vestido de baño')
  await expect(page.getByRole('status')).toHaveText('5 patrones')
  await expect(page.locator('#preset-onyx')).toHaveAttribute('data-visto', 'true')
})
