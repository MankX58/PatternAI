// Flujo de punta a punta: sesión sembrada (solo NODE_ENV=test) → nueva ficha → autoguardado → reabrir → xlsx.
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import JSZip from 'jszip'
import { testSketch } from '../tests/helpers/png.ts'

test('crear, guardar, reabrir y exportar una ficha en el formato del taller', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  const r = await page.request.post('/api/test/session', { data: { email: `e2e-${info.project.name}@example.com` } })
  expect(r.ok()).toBe(true)
  await context.addCookies((await r.json()).cookies)

  await page.goto('/#/fichas')
  await page.getByRole('button', { name: 'Nueva ficha' }).click()
  await expect(page.getByRole('heading', { name: 'Ficha nueva' })).toBeVisible()

  await page.getByLabel('Ficha No.', { exact: true }).fill('VB-777')
  await page.getByLabel('Fecha', { exact: true }).fill('2026-12-05')
  await page.getByLabel('Tipo de prenda', { exact: true }).fill('Vestido de baño enterizo')
  await page.getByLabel('Descripción', { exact: true }).fill('Escote corazón con argolla al centro')
  await page.getByLabel('Cantidad S', { exact: true }).fill('12')
  await page.getByLabel('Cantidad M', { exact: true }).fill('18')
  await page.getByRole('button', { name: 'Agregar talla' }).click()
  await page.getByLabel('Talla 4', { exact: true }).fill('XL')
  await page.getByLabel('Cantidad XL', { exact: true }).fill('6')
  await page.getByLabel('Variante 1, Tela base, Color', { exact: true }).fill('Negro')
  await page.getByLabel('Variante 1, Tela base, Código', { exact: true }).fill('N01')
  await page.getByLabel('Variante 2, Tela complemento, Hilo', { exact: true }).fill('Marfil 120')
  await page.getByRole('button', { name: 'Agregar especificación' }).click()
  await page.getByLabel('Parte', { exact: true }).fill('Escote')
  await page.getByLabel('Detalle', { exact: true }).fill('Ribete de rubber band de 0,5 cm')
  await page.getByLabel('Subir boceto', { exact: true }).setInputFiles({ name: 'boceto.png', mimeType: 'image/png', buffer: Buffer.from(testSketch(600, 800)) })
  await expect(page.getByRole('img', { name: 'Boceto de la ficha' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible()

  // Reabrir: los datos vienen de la BD, no del estado de la página.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ficha VB-777' })).toBeVisible()
  await expect(page.getByLabel('Cantidad XL', { exact: true })).toHaveValue('6')
  await expect(page.getByLabel('Variante 2, Tela complemento, Hilo', { exact: true })).toHaveValue('Marfil 120')
  await page.getByRole('link', { name: 'Mis fichas' }).first().click()
  await expect(page.getByRole('link', { name: /VB-777/ })).toBeVisible()
  await page.getByRole('link', { name: /VB-777/ }).click()

  await expect(page.getByText(/Google Sheets/)).toBeVisible() // hay especificaciones: aviso del cuadro de texto
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Descargar Excel' }).click()])
  expect(download.suggestedFilename()).toBe('ficha-VB-777.xlsx')
  const bytes = readFileSync(await download.path())

  const zip = await JSZip.loadAsync(bytes)
  const cell = await cellReader(zip)
  expect(cell('K2')).toBe('FICHA No. VB-777')
  expect(cell('A2')).toBe('FECHA: 05/12/2026')
  expect(cell('G4')).toBe('TIPO PRENDA  Vestido de baño enterizo')
  expect(['B9', 'C9', 'D9', 'E9'].map(cell)).toEqual(['S', 'M', 'L', 'XL'])
  expect(['B10', 'C10', 'E10'].map(cell)).toEqual([12, 18, 6])
  expect(cell('B17')).toBe('Negro')
  expect(cell('C17')).toBe('N01')
  expect(cell('H18')).toBe('Marfil 120')
  expect(zip.file(/xl\/media\//)).toHaveLength(1) // el boceto; las paletas de ejemplo se quitaron

  // El cuadro de texto lleva la especificación y la plantilla conserva su página A4.
  const drawings = await Promise.all(zip.file(/xl\/drawings\/drawing\d+\.xml$/).map((f) => f.async('string')))
  expect(drawings.join('')).toContain('Ribete de rubber band de 0,5 cm')
  expect(await zip.file('xl/worksheets/sheet1.xml')!.async('string')).toMatch(/<pageSetup[^>]*paperSize="9"/)
  expect(errors).toEqual([])
})

/** Valores de Hoja1 leídos del XML (ExcelJS no carga bajo el runner de Playwright). */
async function cellReader(zip: JSZip) {
  const sst = [...((await zip.file('xl/sharedStrings.xml')!.async('string')).matchAll(/<si>([\s\S]*?)<\/si>/g))].map((m) =>
    [...m[1]!.matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((t) => t[1]).join(''),
  )
  const xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
  return (ref: string): string | number | null => {
    const c = new RegExp(`<c r="${ref}"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)`).exec(xml)
    const v = c?.[2] && /<v>([^<]*)<\/v>/.exec(c[2])?.[1]
    if (!v) return null
    return /t="s"/.test(c[1]!) ? sst[Number(v)]! : Number(v)
  }
}
