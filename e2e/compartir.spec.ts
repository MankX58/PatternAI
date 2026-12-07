// Cotizar y compartir (4f): cotización en PDF de una página, compras por proveedor y orden de corte con la tizada;
// los textos de WhatsApp no llevan datos de otra clienta.
import { expect, test, type Download, type Locator } from '@playwright/test'
import { parte } from './ayuda.ts'
import { readFileSync, writeFileSync } from 'node:fs'

const paginas = async (d: Download) => {
  const texto = readFileSync(await d.path()).toString('latin1')
  expect(texto.startsWith('%PDF-1.4')).toBe(true)
  return (texto.match(/\/MediaBox \[0 0 [\d.]+ [\d.]+\]/g) ?? []).length
}
const mensaje = async (enlace: Locator) => {
  const href = (await enlace.getAttribute('href')) ?? ''
  expect(href.startsWith('https://wa.me/?text=')).toBe(true)
  return decodeURIComponent(href.slice('https://wa.me/?text='.length))
}

test('cotización, compras y orden de corte desde una ficha del catálogo', async ({ page, context }, info) => {
  test.setTimeout(90_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `e2e-compartir-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)
  await page.request.put('/api/brand', { data: { nombre: 'Taller C', responsable: 'Ana', coleccion: 'Verano', tallas: ['S', 'M', 'L'], colores: ['Negro'] } })
  // Otra clienta del taller: nada suyo puede salir en lo que se comparte de esta ficha.
  await page.request.post('/api/clientas', { data: { nombre: 'Otra Clienta', notas: '', tomas: [{ fecha: '2026-12-01', medidas: { waist: 777 } }] } })

  await page.goto('/#/catalogo/vestido-bano-enterizo/ficha')
  const crear = page.getByRole('button', { name: 'Crear ficha con este diseño' })
  await expect(crear).toBeEnabled({ timeout: 20_000 })
  await crear.click()
  await expect(page.getByRole('heading', { name: 'Proyecto: molde y ficha' })).toBeVisible({ timeout: 20_000 })

  await parte(page, 'Compartir')
  const seccion = page.getByRole('region', { name: 'Cotizar y compartir' })
  await seccion.scrollIntoViewIfNeeded()
  await seccion.getByLabel('Para', { exact: true }).fill('Lucía')
  await expect(seccion.getByRole('radio', { name: /^Detal \$/ })).toBeChecked() // precio del escandallo
  await seccion.getByLabel('Cantidad', { exact: true }).fill('2')
  await expect(seccion.getByText(/^Total \$ [\d.]+, saldo \$ [\d.]+$/)).toBeVisible()
  const texto = await mensaje(seccion.getByRole('link', { name: 'Enviar por WhatsApp' }))
  expect(texto).toContain('Hola, Lucía.')
  expect(texto).toContain('Cantidad: 2')
  expect(texto).not.toMatch(/Otra Clienta|777|77,7/)
  const [cot] = await Promise.all([page.waitForEvent('download'), seccion.getByRole('button', { name: 'Descargar cotización (PDF)' }).click()])
  expect(cot.suggestedFilename()).toBe('cotizacion-VB-001.pdf')
  expect(await paginas(cot)).toBe(1)
  writeFileSync(`test-results/cotizacion-${info.project.name}.pdf`, readFileSync(await cot.path()))

  await seccion.getByRole('tab', { name: 'Compras' }).click()
  await expect(seccion.getByRole('heading', { name: 'Sin proveedor' })).toBeVisible()
  const pedido = await mensaje(seccion.getByRole('link', { name: 'Enviar por WhatsApp' }))
  expect(pedido).toContain('VB-001')
  expect(pedido).not.toMatch(/Otra Clienta|Lucía/)

  await seccion.getByRole('tab', { name: 'Orden de corte' }).click()
  await expect(seccion.getByText(/La orden lleva la tizada: [\d,]+ m de largo/)).toBeVisible({ timeout: 30_000 })
  const orden = await mensaje(seccion.getByRole('link', { name: 'Enviar por WhatsApp' }))
  expect(orden).toContain('orden de corte de la ficha VB-001')
  const [pdf] = await Promise.all([page.waitForEvent('download'), seccion.getByRole('button', { name: 'Descargar orden de corte (PDF)' }).click()])
  expect(await paginas(pdf)).toBeGreaterThanOrEqual(2) // la orden y la tizada
  writeFileSync(`test-results/orden-${info.project.name}.pdf`, readFileSync(await pdf.path()))
  expect(errors).toEqual([])
})
