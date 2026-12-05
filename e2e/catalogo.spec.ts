// Catálogo sin sesión: buscar "vestido de baño", filtrar y abrir un preset con su atribución.
import { expect, test } from '@playwright/test'

test('buscar vestido de baño, filtrar y ver la atribución del preset', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Catálogo de patrones' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(/73 patrones/)

  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('vestido de baño')
  await expect(page.getByRole('status')).toHaveText('4 patrones')
  const onyx = page.locator('.preset', { hasText: 'Enterizo de baño Onyx' })
  await expect(onyx).toContainText('Basado en "Onyx one-piece" de Thrunic, FreeSewing (licencia MIT).')

  // En móvil los filtros arrancan plegados.
  if (await page.getByRole('button', { name: /Mujer/ }).isHidden()) await page.getByText('Filtros', { exact: true }).click()
  await page.getByRole('button', { name: /Mujer/ }).click()
  await expect(page.getByRole('status')).toHaveText('1 patrón')
  await expect(page.locator('.preset')).toContainText('Top de bikini Bee')
  await page.getByRole('button', { name: 'Quitar filtros' }).click()
  await expect(page.getByRole('status')).toHaveText(/73 patrones/)

  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('vestido de baño')
  await onyx.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Enterizo de baño Onyx' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Contorno de las piezas/ })).toBeVisible()
  await expect(page.getByText('Contorno de cadera')).toBeVisible() // medidas en español
  await expect(page.getByRole('link', { name: 'Ver el diseño original' })).toHaveAttribute('href', 'https://freesewing.eu/designs/onyx/')
  const img = await page.getByRole('img', { name: /Contorno de las piezas/ }).evaluate((el: HTMLImageElement) => el.naturalWidth)
  expect(img).toBeGreaterThan(0)
  expect(errors).toEqual([])
})
