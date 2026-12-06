// Modo proyector (4b): se calibra con un cuadro de 10 cm y el molde sale a esa escala; la calibración queda guardada.
import { expect, test } from '@playwright/test'

const PX_MM = 96 / 25.4

test('proyector: calibración, escala real, una pieza, giro y espejo', async ({ page }) => {
  test.setTimeout(90_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/catalogo/aaron/molde')
  const proyectar = page.getByRole('button', { name: 'Proyectar en la mesa' })
  await expect(proyectar).toBeVisible({ timeout: 20_000 })
  await proyectar.click()

  // Sin calibración guardada, empieza por el cuadro de 10 cm.
  const proyector = page.getByRole('dialog', { name: 'Proyector' })
  const cuadro = proyector.getByTestId('cuadro-calibracion')
  await expect(cuadro).toBeVisible()
  expect((await cuadro.boundingBox())!.width).toBeCloseTo(100 * PX_MM, 0)
  // Sobre la mesa midió 9,5 cm: el cuadro crece hasta medir 10.
  await proyector.getByRole('textbox', { name: 'Mide' }).fill('9,5')
  await proyector.getByRole('button', { name: 'Ajustar' }).click()
  const pxMm = (PX_MM * 10) / 9.5
  expect((await cuadro.boundingBox())!.width).toBeCloseTo(100 * pxMm, 0)
  await proyector.getByLabel('Nombre del proyector').fill('Proyector del taller')
  await proyector.getByRole('button', { name: 'Listo, mide 10 cm' }).click()

  // El molde entero a esa escala: 1 mm del molde = pxMm px.
  const dibujo = proyector.getByRole('img', { name: 'Molde a tamaño real' })
  await expect(dibujo).toBeVisible()
  const ancho = Number((await dibujo.evaluate((el) => (el as HTMLElement).style.width)).replace('px', ''))
  const texto = await page.locator('.molde-barra .nota').first().textContent() // "El molde ocupa 63 × 60 cm"
  const cm = Number(/(\d+) ×/.exec(texto ?? '')?.[1])
  expect(Math.abs(ancho / pxMm / 10 - cm)).toBeLessThan(1)

  // Una pieza a la vez, girada y en espejo.
  await proyector.getByRole('combobox').first().selectOption({ label: 'Ribete de punto de la sisa' })
  const angosto = Number((await dibujo.evaluate((el) => (el as HTMLElement).style.width)).replace('px', ''))
  expect(angosto / pxMm).toBeLessThan(100) // el ribete mide 6,4 cm de ancho
  await proyector.getByRole('button', { name: 'Girar 90°' }).click()
  await proyector.getByRole('button', { name: 'Espejo' }).click()
  await expect(proyector.getByRole('button', { name: 'Espejo' })).toHaveAttribute('aria-pressed', 'true')
  expect(await dibujo.evaluate((el) => (el as HTMLElement).style.transform)).toContain('rotate(90deg) scaleX(-1)')
  await proyector.getByRole('button', { name: 'Salir' }).click()
  await expect(proyector).toBeHidden()

  // La calibración quedó guardada: al volver no pide el cuadro.
  await proyectar.click()
  await expect(proyector.getByRole('img', { name: 'Molde a tamaño real' })).toBeVisible()
  await expect(proyector.getByTestId('cuadro-calibracion')).toBeHidden()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('confeccia:proyector') ?? '{}'))).toMatchObject({ actual: 'Proyector del taller' })
  expect(errors).toEqual([])
})
