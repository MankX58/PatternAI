// Revisión de plantillas con una modista (3l): sin sesión, se eligen las prendas y sale el PDF con la columna
// "Corrección" en blanco (guía + una hoja o más por prenda).
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test('imprimir las plantillas para revisarlas con una modista', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Se llega desde la plantilla del tipo de prenda (pestaña Ficha y plano), que está por revisar.
  await page.goto('/#/catalogo/vestido-bano-enterizo/ficha')
  await page.getByRole('link', { name: 'Imprimir para revisar con una modista' }).click()
  await expect(page.getByRole('heading', { name: 'Revisión de plantillas con una modista' })).toBeVisible()
  await expect(page.getByText('Qué mirar')).toBeVisible()

  const prendas = page.getByRole('group', { name: 'Prendas para imprimir' }).getByRole('checkbox')
  const total = await prendas.count()
  expect(total).toBeGreaterThan(10)
  for (let i = 0; i < total; i++) await prendas.nth(i).uncheck()
  await expect(page.getByRole('button', { name: /^Descargar PDF para revisar/ })).toBeDisabled()
  await page.getByRole('checkbox', { name: /^Vestido de baño/ }).check()
  await page.getByRole('checkbox', { name: /^Camiseta/ }).check()
  await page.screenshot({ path: `test-results/revision-${info.project.name}.png`, fullPage: true })

  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar PDF para revisar (2 prendas)' }).click()])
  expect(pdf.suggestedFilename()).toBe('revision-plantillas.pdf')
  const bytes = readFileSync(await pdf.path())
  const paginas = bytes.toString('latin1').match(/\/MediaBox \[0 0 595\.276 841\.89\]/g) ?? []
  expect(paginas.length).toBeGreaterThanOrEqual(3) // guía + 2 prendas
  writeFileSync(`test-results/revision-${info.project.name}.pdf`, bytes)
  expect(errors).toEqual([])
})
