import { expect, test } from '@playwright/test'

test('el prototipo v1 sigue cargando', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/prototipo')
  await expect(page).toHaveTitle(/ConfeccIA/)
  await expect(page.getByRole('heading', { name: 'Selecciona un modelo base' })).toBeVisible()
  await page.getByPlaceholder('Buscar patrón...').fill('aaron')
  await expect(page.locator('.gallery-card')).toHaveCount(1)
  expect(errors).toEqual([])
})
