// Flujo de punta a punta: sesión sembrada (solo NODE_ENV=test) → nueva ficha → autoguardado → reabrir → xlsx.
import { readFileSync, writeFileSync } from 'node:fs'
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
  await expect(page.getByRole('heading', { name: 'Ficha FT-001' })).toBeVisible() // 3e: número automático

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
  await expect(page.getByRole('img', { name: 'Dibujo base del plano' })).toBeVisible()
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
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar Excel' }).click()])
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
  expect(cell('C17')).toBe('N01') // el código escrito queda
  expect(cell('D17')).toBe('Negro') // hilo tono a tono, solo
  expect(cell('H18')).toBe('Marfil 120')
  // El boceto y las paletas de las variantes 1 (negro) y 2 (hilo marfil); las de ejemplo de la plantilla se quitaron.
  expect(zip.file(/xl\/media\//)).toHaveLength(3)

  // El cuadro de texto lleva la especificación y la plantilla conserva su página A4.
  const drawings = await Promise.all(zip.file(/xl\/drawings\/drawing\d+\.xml$/).map((f) => f.async('string')))
  expect(drawings.join('')).toContain('Ribete de rubber band de 0,5 cm')
  expect(await zip.file('xl/worksheets/sheet1.xml')!.async('string')).toMatch(/<pageSetup[^>]*paperSize="9"/)
  await expect(page.getByText(/puede no caber en su celda/)).toHaveCount(0)

  // Texto que no cabe en su celda (3j): el Excel sale igual y el editor dice qué campo revisar y lleva a él.
  const marca = page.locator('#f-meta-marca')
  await marca.fill('Confecciones La Modista de Medellín y Compañía S.A.S. Ltda')
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible()
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar Excel' }).click()])
  const aviso = page.getByRole('status').filter({ hasText: 'puede no caber en su celda' })
  await expect(aviso).toBeVisible()
  await aviso.getByRole('button', { name: 'Marca' }).click()
  await expect(marca).toBeFocused()
  expect(errors).toEqual([])
})

test('arma el taller con el asistente y crea la ficha desde un preset sin escribir nada más', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `e2e-preset-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)

  // Primero, "Arma tu taller" (UI_AUDIT U-01): se ofrece en Mis fichas y cada paso guarda.
  await page.goto('/#/fichas')
  await page.getByRole('link', { name: 'Arma tu taller (3 pasos)' }).click()
  await page.getByLabel('Marca', { exact: true }).fill('Taller E2E')
  await page.getByLabel('Responsable de las fichas').fill('Ana')
  await page.getByLabel('Colección actual').fill('Verano 2027')
  await page.getByRole('button', { name: 'Guardar y seguir' }).click()
  await expect(page.getByRole('heading', { name: 'Paso 2 de 3: Tallas y colores' })).toBeFocused()
  await page.getByRole('checkbox', { name: 'XL', exact: true }).check()
  await page.getByLabel('Color 1').fill('Negro')
  await page.getByLabel('Color 2').fill('Coral')
  await page.getByRole('button', { name: 'Guardar y seguir' }).click()
  await page.getByRole('button', { name: 'Saltar por ahora' }).click()
  await expect(page.getByRole('heading', { name: 'Listo. ¿Qué quieres hacer primero?' })).toBeVisible()
  await page.getByRole('link', { name: 'Elegir un diseño del catálogo' }).click()

  await page.getByRole('searchbox', { name: 'Buscar patrón' }).fill('vestido de baño')
  await page.locator('.preset').first().click()
  await page.getByRole('link', { name: 'Ficha y plano' }).click()
  await page.getByRole('group', { name: 'Escote' }).getByRole('radio', { name: 'En V' }).check()
  const crear = page.getByRole('button', { name: 'Crear ficha con este diseño' })
  await expect(crear).toBeEnabled({ timeout: 20_000 }) // espera el molde para calcular el consumo
  await crear.click()

  await expect(page.getByRole('heading', { name: 'Ficha VB-001' })).toBeVisible({ timeout: 20_000 }) // 3e: número por tipo
  await expect(page.getByLabel(/^Tipo de prenda/)).toHaveValue('Vestido de baño')
  await expect(page.getByLabel(/^Línea/)).toHaveValue('Beachwear - Femenino')
  await expect(page.getByLabel(/^Marca/)).toHaveValue('Taller E2E')
  await expect(page.getByLabel(/^Descripción/)).toHaveValue(/Escote: En V/)
  await expect(page.getByLabel('Variante 2, Tela base, Color', { exact: true })).toHaveValue('Coral')
  // Código, hilo y forro salen del color; cada variante con su paleta.
  await expect(page.getByLabel('Variante 2, Tela base, Código', { exact: true })).toHaveValue('#F0766A')
  await expect(page.getByLabel('Variante 2, Tela complemento, Color', { exact: true })).toHaveValue('Piel')
  await expect(page.getByRole('img', { name: /^Paleta de la variante 2: Coral #F0766A, Piel #E0B99A/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /^Paleta de la variante 1: Negro #121212/ })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Dibujo base del plano' })).toBeVisible()
  await expect(page.getByLabel('Parte', { exact: true }).first()).toHaveValue('Escote en V')
  const molde = page.getByRole('region', { name: 'Corte y medidas' })
  await expect(molde.getByRole('row', { name: /Delantero/ }).first()).toBeVisible()
  const hojas = page.getByRole('region', { name: 'Materiales, procesos y costos' })
  await expect(hojas.getByText('Calculado con las piezas del molde', { exact: false }).first()).toBeAttached()

  // Editar un dato lo marca como editado.
  await page.getByLabel(/^Colección/).fill('Invierno')
  await page.getByLabel('Cantidad S', { exact: true }).fill('7')
  await expect(page.getByText('editado')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible()

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar Excel' }).click()])
  const zip = await JSZip.loadAsync(readFileSync(await download.path()))
  const cell = await cellReader(zip)
  expect(cell('G4')).toBe('TIPO PRENDA  Vestido de baño')
  expect(['B9', 'C9', 'D9', 'E9'].map(cell)).toEqual(['S', 'M', 'L', 'XL'])
  expect(['B17', 'C17', 'D17', 'B18'].map(cell)).toEqual(['Negro', '#121212', 'Negro', 'Negro']) // forro negro con base negra
  expect(['F17', 'G17', 'H17', 'F18', 'G18', 'H18'].map(cell)).toEqual(['Coral', '#F0766A', 'Coral', 'Piel', '#E0B99A', 'Coral'])
  expect(zip.file(/xl\/media\//)).toHaveLength(3) // el plano y las paletas de las variantes 1 y 2
  const drawings = await Promise.all(zip.file(/xl\/drawings\/drawing\d+\.xml$/).map((f) => f.async('string')))
  expect(drawings.join('')).toContain('Escote en V')

  // PDF (3k): la hoja del taller y las cuatro hojas adicionales, a tamaño A4 o carta exacto.
  for (const [papel, caja] of [['A4', '595.276 841.89'], ['Carta', '612 792']] as const) {
    await page.getByRole('group', { name: 'Papel del PDF' }).getByRole('radio', { name: papel }).check()
    const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar PDF' }).click()])
    expect(pdf.suggestedFilename()).toBe('ficha-VB-001.pdf')
    const texto = readFileSync(await pdf.path()).toString('latin1')
    expect(texto.startsWith('%PDF-1.4')).toBe(true)
    const paginas = texto.match(/\/MediaBox \[0 0 [\d.]+ [\d.]+\]/g) ?? []
    expect(paginas.length).toBeGreaterThanOrEqual(5)
    expect(paginas.every((m) => m.endsWith(`${caja}]`))).toBe(true)
    if (papel === 'A4') writeFileSync(`test-results/ficha-${info.project.name}.pdf`, readFileSync(await pdf.path()))
  }

  // Segunda vez: la marca ya está, la ficha sale directo.
  await page.goto('/#/catalogo/vestido-bano-enterizo/ficha')
  await expect(page.getByRole('button', { name: 'Crear ficha con este diseño' })).toBeEnabled({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Crear ficha con este diseño' }).click()
  // 3e: el número sigue y las cantidades salen de la ficha anterior.
  await expect(page.getByRole('heading', { name: 'Ficha VB-002' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel('Cantidad S', { exact: true })).toHaveValue('7')
  await expect(page.getByText('de tu última ficha').first()).toBeVisible()
  await expect(page.getByLabel(/^Responsable/)).toHaveValue('Ana')
  expect(errors).toEqual([])
})

test('proyecto: ajustar el molde con medidas propias, duplicar, borrar y mis datos', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `e2e-proyecto-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)
  await page.request.put('/api/brand', { data: { nombre: 'Taller P', responsable: 'Ana', coleccion: 'Verano', tallas: ['S', 'M', 'L'], colores: ['Negro'] } })

  await page.goto('/#/catalogo/vestido-bano-enterizo/ficha')
  await expect(page.getByRole('button', { name: 'Crear ficha con este diseño' })).toBeEnabled({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Crear ficha con este diseño' }).click()
  await expect(page.getByRole('heading', { name: 'Proyecto: molde y ficha' })).toBeVisible({ timeout: 20_000 })
  // Metros de la tela principal en la pestaña Materiales.
  const metros = () => page.getByRole('region', { name: 'Materiales, procesos y costos' }).getByLabel(/^Metros de /).first()
  const consumoAntes = await metros().inputValue()

  // Molde del proyecto: talla L y una medida propia, guardado en la ficha.
  await page.getByRole('link', { name: 'Ajustar el molde' }).click()
  await expect(page.getByRole('heading', { name: /Molde de la ficha/ })).toBeVisible()
  await page.getByRole('radio', { name: 'L', exact: true }).check()
  await page.getByRole('button', { name: 'Medidas de una clienta' }).click()
  await page.getByLabel(/Contorno de glúteo/).fill('130')
  const guardar = page.getByRole('button', { name: 'Guardar en la ficha' })
  await expect(guardar).toBeEnabled({ timeout: 20_000 }) // deshabilitado mientras se redibuja
  await guardar.click()
  await expect(page.getByText('Guardado en la ficha.')).toBeVisible()
  await page.getByRole('link', { name: 'Volver a la ficha' }).click()
  const panel = page.getByRole('region', { name: 'Proyecto: molde y ficha' })
  await expect(panel).toContainText('molde en talla L')
  await expect(panel).toContainText('Con 1 medida propia.')
  await expect(metros()).not.toHaveValue(consumoAntes)

  // Variante: se duplica, se abre la copia y se puede borrar.
  const original = page.url()
  await page.getByRole('button', { name: 'Duplicar para una variante' }).click()
  await expect.poll(() => page.url()).not.toBe(original)
  await expect(panel).toContainText('Con 1 medida propia.')
  await page.getByRole('button', { name: 'Borrar ficha' }).click()
  await page.getByRole('dialog', { name: /¿Borrar la ficha/ }).getByRole('button', { name: 'Borrar ficha' }).click()
  await expect(page.getByRole('heading', { name: 'Mis fichas' })).toBeVisible()
  await expect(page.locator('.lista-fichas li')).toHaveCount(1)

  // Mis datos (en el menú de cuenta): descargar (con las medidas) y borrar todo.
  await page.getByRole('button', { name: /Tu cuenta/ }).click()
  await page.getByRole('link', { name: 'Mis datos' }).click()
  await expect(page.locator('#menu-cuenta')).toBeHidden()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Descargar mis datos' }).click()])
  const datos = JSON.parse(readFileSync(await download.path(), 'utf8'))
  expect(datos.fichas).toHaveLength(1)
  expect(datos.fichas[0].doc.origen.medidas.seat).toBe(1300)
  const borrar = page.getByRole('button', { name: 'Borrar todos mis datos' })
  await expect(borrar).toBeDisabled()
  await page.getByLabel('Escribe BORRAR para confirmar').fill('BORRAR')
  await borrar.click()
  await expect(page.getByRole('searchbox', { name: 'Buscar patrón' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Tu cuenta/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
  expect((await page.request.get('/api/sheets')).status()).toBe(401)
  expect(errors).toEqual([])
})

test('un color por su código y una tela base en degradado, en la paleta y en el Excel', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `e2e-degradado-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)
  await page.goto('/#/fichas')
  await page.getByRole('button', { name: 'Nueva ficha' }).click()

  // Un código sin nombre en la tabla: queda en Código y el color toma el nombre más parecido.
  await page.getByLabel('Variante 1, Tela base, Color', { exact: true }).fill('#F54927')
  await expect(page.getByLabel('Variante 1, Tela base, Color', { exact: true })).toHaveValue('Rojo')
  await expect(page.getByLabel('Variante 1, Tela base, Código', { exact: true })).toHaveValue('#F54927')
  await expect(page.getByLabel('Variante 1, Tela base, Hilo', { exact: true })).toHaveValue('Rojo')

  await page.getByRole('button', { name: 'Tela base en degradado' }).nth(1).click()
  await page.getByLabel('Nombre del color 1 del degradado').fill('Morado') // nombre de la tabla: trae su color
  await expect(page.getByLabel('Código del color 1 del degradado')).toHaveValue('#6C3A8C')
  await page.getByLabel('Código del color 1 del degradado').fill('#47243B') // el nombre escrito se queda
  await expect(page.getByLabel('Nombre del color 1 del degradado')).toHaveValue('Morado')
  await page.getByLabel('Código del color 2 del degradado').fill('#0A0508')
  await expect(page.getByLabel('Nombre del color 2 del degradado')).toHaveValue('Negro')
  await page.getByRole('button', { name: 'Añadir otro color' }).click()
  await page.getByLabel('Código del color 3 del degradado').fill('#43050a')
  await page.getByLabel('Nombre del color 3 del degradado').fill('Rojo vino') // el color propio se queda
  await expect(page.getByLabel('Elegir el color 3 del degradado')).toHaveValue('#43050a')
  await expect(page.getByLabel('Variante 2, Tela base, Color', { exact: true })).toHaveValue('Degradado morado, negro y rojo vino')
  await expect(page.getByLabel('Variante 2, Tela base, Código', { exact: true })).toHaveValue('#47243B #0A0508 #43050A')
  await expect(page.getByLabel('Variante 2, Tela base, Hilo', { exact: true })).toHaveValue('Negro')
  await expect(page.getByRole('img', { name: 'Paleta de la variante 2: Morado #47243B, Negro #0A0508, Rojo vino #43050A' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Paleta de la variante 1: Rojo #F54927' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible()

  // Reabrir: el degradado se guardó.
  await page.reload()
  await expect(page.getByLabel('Nombre del color 3 del degradado')).toHaveValue('Rojo vino')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar Excel' }).click()])
  const zip = await JSZip.loadAsync(readFileSync(await download.path()))
  const cell = await cellReader(zip)
  expect(['B17', 'C17', 'D17'].map(cell)).toEqual(['Rojo', '#F54927', 'Rojo'])
  expect(['F17', 'G17', 'H17'].map(cell)).toEqual(['Degradado morado, negro y rojo vino', '#47243B #0A0508 #43050A', 'Negro'])
  expect(zip.file(/xl\/media\//)).toHaveLength(2) // las paletas de las variantes 1 y 2

  // Quitar el degradado: la tela base queda del primer color.
  await page.getByRole('button', { name: 'Quitar el degradado' }).click()
  await expect(page.getByLabel('Variante 2, Tela base, Color', { exact: true })).toHaveValue('Morado')
  await expect(page.getByLabel('Variante 2, Tela base, Código', { exact: true })).toHaveValue('#47243B')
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
