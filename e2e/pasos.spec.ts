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

  // Se abre solo el primer paso; "Listo" lo marca y abre el siguiente.
  await expect(page.getByText(/0 de \d+ pasos hechos/)).toBeVisible()
  const abiertos = page.locator('.paso-cabeza button[aria-expanded="true"]')
  await expect(abiertos).toHaveCount(1)
  await expect(page.locator('[data-abierto] .paso-texto img').first()).toBeVisible()
  await page.getByRole('button', { name: 'Listo, siguiente paso' }).first().click()
  await expect(page.getByText(/1 de \d+ pasos hechos/)).toBeVisible()
  await expect(abiertos).toHaveCount(1)
  await expect(page.getByRole('checkbox').first()).toBeChecked()
  // El botón redondo del número también marca el paso.
  await page.getByRole('checkbox').nth(1).check()
  await expect(page.getByText(/2 de \d+ pasos hechos/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/2 de \d+ pasos hechos/)).toBeVisible()
  await expect(page.getByRole('checkbox').first()).toBeChecked()
  expect(errors).toEqual([])
})

test('un diseño sin traducir muestra la guía original en inglés', async ({ page }) => {
  await page.goto('/#/catalogo/simone/pasos')
  await expect(page.locator('.corte table')).toBeVisible()
  await expect(page.getByText(/aún no tiene el paso a paso en español/)).toBeVisible()
  await expect(page.locator('ol.pasos-costura[lang="en"]')).toContainText('Bust Darts')
  await expect(page.getByText(/versión original en inglés/)).toBeVisible()
})

test('un diseño sin guía enlaza al diseño en FreeSewing', async ({ page }) => {
  await page.goto('/#/catalogo/sabrina/pasos')
  await expect(page.locator('.corte table')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ver el diseño en FreeSewing' })).toHaveAttribute('href', 'https://freesewing.org/docs/designs/sabrina')
})
