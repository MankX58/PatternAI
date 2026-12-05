// Molde en pantalla: talla de muestra, medidas propias, opciones en español y margen de costura.
import { expect, test, type Page } from '@playwright/test'

const papel = async (page: Page) => {
  const t = await page.getByText(/El molde ocupa/).textContent()
  const [, a, b] = /(\d+) × (\d+)/.exec(t ?? '') ?? []
  return { ancho: Number(a), alto: Number(b) }
}

test('ver y ajustar el molde de un preset', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/catalogo/aaron')
  await expect(page.getByRole('link', { name: 'Molde', exact: true })).toHaveAttribute('aria-current', 'page')
  const molde = page.getByRole('img', { name: 'Molde de Camiseta esqueleto Aaron con todas sus piezas' })
  await expect(molde).toBeVisible()
  await expect.poll(() => molde.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByText(/El molde ocupa/)).toBeVisible()
  const antes = await papel(page)

  // Talla más grande → molde más grande.
  await page.getByRole('combobox', { name: 'Talla', exact: true }).selectOption('dama-3XL')
  await expect.poll(() => papel(page).then((p) => p.ancho)).toBeGreaterThan(antes.ancho)

  // Opción en español: más largo.
  const conTalla = await papel(page)
  await page.locator('summary', { hasText: 'Estilo' }).click()
  await page.getByLabel(/Largo adicional/).fill('0.4')
  await expect.poll(() => papel(page).then((p) => p.alto)).toBeGreaterThan(conTalla.alto)

  // Medida propia: el resumen lo cuenta y se puede volver a la talla.
  await page.getByText('Medidas', { exact: true }).click()
  await page.getByLabel(/Contorno de pecho/).fill('120')
  await expect(page.getByText('Medidas (1 cambiada)')).toBeVisible()
  await page.getByRole('button', { name: 'Volver a las medidas de la talla' }).click()
  await expect(page.getByText('Medidas', { exact: true })).toBeVisible()

  // Sin margen de costura cambia el dibujo.
  const src = await molde.getAttribute('src')
  await page.getByLabel('Incluir margen de costura').uncheck()
  await expect.poll(() => molde.getAttribute('src')).not.toBe(src)

  await page.getByRole('link', { name: 'Ficha y plano' }).click()
  await expect(page.getByRole('img', { name: /Dibujo plano/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('el vestido de baño propio abre en la ficha y avisa que el molde llega después', async ({ page }) => {
  await page.goto('/#/catalogo/vestido-bano-enterizo')
  await expect(page.getByRole('link', { name: 'Ficha y plano' })).toHaveAttribute('aria-current', 'page')
  await page.getByRole('link', { name: 'Molde', exact: true }).click()
  await expect(page.getByText(/El patrón por medidas llega más adelante/)).toBeVisible()
})
