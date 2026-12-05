// Paso a paso: lista de corte desde el molde, pasos que se marcan y se recuerdan, y diseños sin traducir.
import { expect, test } from '@playwright/test'

test('seguir el paso a paso de un diseño traducido', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/catalogo/aaron')
  await page.getByRole('link', { name: 'Paso a paso', exact: true }).click()
  await expect(page).toHaveURL(/#\/catalogo\/aaron\/pasos$/)

  const corte = page.locator('.corte table')
  await expect(corte.getByRole('rowheader', { name: 'Delantero' })).toBeVisible()
  await expect(corte.getByRole('row', { name: /Ribete de punto de la sisa\s+2/ })).toContainText('en espejo')

  await expect(page.getByText(/0 de \d+ pasos hechos/)).toBeVisible()
  await page.getByRole('checkbox').first().check()
  await expect(page.getByText(/1 de \d+ pasos hechos/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/1 de \d+ pasos hechos/)).toBeVisible()
  await expect(page.getByRole('checkbox').first()).toBeChecked()
  await expect(page.locator('.paso-texto img').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('un diseño sin traducir enlaza a las instrucciones originales', async ({ page }) => {
  await page.goto('/#/catalogo/simone/pasos')
  await expect(page.locator('.corte table')).toBeVisible()
  await expect(page.getByText('El paso a paso de este diseño aún no está en español.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ver las instrucciones originales (en inglés)' })).toHaveAttribute('href', 'https://freesewing.org/docs/designs/simone/instructions')
})
