// E2E de cierre de la Fase 2 (PLAN.md §7.3): del catálogo al molde impreso, el paso a paso y la ficha en Excel,
// sin escribir nada a mano (la marca ya está guardada).
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { abrirPaso } from './pasos-molde.ts'
import JSZip from 'jszip'

test('cierre de la Fase 2: buscar, talla, escote, molde en carta, paso a paso y ficha en xlsx', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `cierre2-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)
  await page.request.put('/api/brand', { data: { nombre: 'Taller Cierre', responsable: 'Ana', coleccion: 'Verano', tallas: ['S', 'M', 'L'], colores: ['Negro'] } })

  // 1. Buscar y elegir el preset y una talla de muestra.
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('vestido de baño')
  await page.locator('.preset', { hasText: 'Vestido de baño enterizo clásico' }).click()
  const molde = page.getByRole('img', { name: /^Molde de Vestido de baño enterizo clásico/ })
  await expect(molde).toBeVisible({ timeout: 20_000 }) // el primer dibujo carga el diseño en el Worker
  await page.getByRole('radio', { name: 'L', exact: true }).check()

  // 2. Cambiar el escote.
  const src = await molde.getAttribute('src')
  await abrirPaso(page, 'Diseño')
  await page.locator('summary', { hasText: 'Estilo' }).click()
  await page.getByRole('group', { name: 'Escote' }).getByRole('radio', { name: 'En V' }).check()
  await expect.poll(() => molde.getAttribute('src')).not.toBe(src)

  // 3. Imprimir en carta: hoja de 612 × 792 pt y cuadro de prueba de 5 cm medido en la imagen de la portada.
  await abrirPaso(page, 'Imprimir')
  await page.getByRole('radio', { name: /^Carta/ }).check()
  const d = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar PDF para imprimir' }).click()
  const pdf = await (await (await d).createReadStream()).toArray().then((c) => Buffer.concat(c))
  const texto = pdf.toString('latin1')
  for (const [, w, h] of texto.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)) expect([w, h].sort()).toEqual(['612', '792'])
  const ini = texto.indexOf('/Subtype /Image')
  const desde = texto.indexOf('stream\n', ini) + 'stream\n'.length
  const largo = Number(/\/Length (\d+)/.exec(texto.slice(ini))![1])
  const jpeg = pdf.subarray(desde, desde + largo).toString('base64')
  // La raya más larga de tinta en la portada es el borde del cuadro: 50 mm a 200 ppp ≈ 394 px.
  const raya = await page.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b64}`)).blob())
    const c = new OffscreenCanvas(img.width, img.height)
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const { data } = ctx.getImageData(0, 0, img.width, img.height)
    let max = 0
    for (let y = 0; y < img.height; y++) {
      let run = 0
      for (let x = 0; x < img.width; x++) {
        const i = (y * img.width + x) * 4
        run = data[i]! + data[i + 1]! + data[i + 2]! < 300 ? run + 1 : 0
        if (run > max) max = run
      }
    }
    return { max, pxPorMm: img.width / 215.9 }
  }, jpeg)
  expect(raya.max / raya.pxPorMm).toBeGreaterThan(49)
  expect(raya.max / raya.pxPorMm).toBeLessThan(51)

  // 4. Abrir el paso a paso.
  await page.getByRole('link', { name: 'Paso a paso', exact: true }).click()
  await expect(page.locator('.corte table')).toContainText('Forro de entrepierna')

  // 5. Crear la ficha (con el escote elegido en el molde) y descargar el xlsx.
  await page.getByRole('link', { name: 'Ficha y plano' }).click()
  await expect(page.getByLabel('Escote')).toHaveValue('v')
  const crear = page.getByRole('button', { name: 'Crear ficha con este diseño' })
  await expect(crear).toBeEnabled({ timeout: 20_000 })
  await crear.click()
  await expect(page.getByRole('heading', { name: 'Ficha nueva' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel(/^Marca/)).toHaveValue('Taller Cierre')
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible()
  const [x] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Descargar Excel' }).click()])
  const zip = await JSZip.loadAsync(readFileSync(await x.path()))
  expect(zip.file(/xl\/media\//)).toHaveLength(1)
  const dibujo = (await Promise.all(zip.file(/xl\/drawings\/drawing\d+\.xml$/).map((f) => f.async('string')))).join('')
  expect(dibujo).toContain('Escote en V')
  expect(errors).toEqual([])
})
