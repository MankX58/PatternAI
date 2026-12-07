// Clientas y tallas (4c): una clienta con sus medidas, el molde "para" ella, guardar medidas desde el molde y la
// tabla de tallas de la marca en vez de las estándar.
import { expect, test } from '@playwright/test'

test('clientas: medidas, molde para una clienta y tabla de tallas de la marca', async ({ page, context }, info) => {
  test.setTimeout(90_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const r = await page.request.post('/api/test/session', { data: { email: `clientas-${info.project.name}@example.com` } })
  await context.addCookies((await r.json()).cookies)
  await page.request.put('/api/brand', { data: { nombre: 'Taller Clientas', responsable: 'Ana', coleccion: 'Verano', tallas: ['S', 'M', 'L'], colores: ['Negro'] } })

  // Una clienta nueva con tres medidas (en cm, con coma).
  await page.goto('/#/clientas')
  await page.getByRole('button', { name: 'Nueva clienta' }).click()
  const ficha = page.locator('.clienta')
  await ficha.getByLabel('Nombre').fill('Ana Prueba')
  await ficha.getByLabel(/^1\s*Contorno de pecho/).fill('96,5')
  await ficha.getByLabel(/^2\s*Contorno de cintura/).fill('76')
  await ficha.getByLabel(/^6\s*Talle espalda/).fill('41')
  await ficha.getByRole('button', { name: 'Guardar clienta' }).click()
  await expect(ficha.getByText('Clienta guardada.')).toBeVisible()
  await expect(page.locator('.clientas-lista').getByRole('button', { name: /Ana Prueba/ })).toContainText('3 medidas')

  // Una medida fuera de rango no se guarda.
  await ficha.getByLabel(/^2\s*Contorno de cintura/).fill('900')
  await ficha.getByRole('button', { name: 'Guardar clienta' }).click()
  // El error va en el campo, con una sugerencia, y el foco va a él (UI_AUDIT CL-01).
  const cintura = ficha.getByLabel(/^2\s*Contorno de cintura/)
  await expect(cintura).toBeFocused()
  await expect(cintura).toHaveAttribute('aria-invalid', 'true')
  await expect(cintura).toHaveAccessibleDescription('900 cm es demasiado. ¿Querías decir 90?')
  await expect(ficha.getByRole('alert')).toContainText('Revisa 1 dato antes de guardar')
  await cintura.fill('76')

  // Elegir un diseño para ella: el catálogo lo avisa y el molde abre con sus medidas.
  await ficha.getByRole('button', { name: 'Elegir un diseño para Ana Prueba' }).click()
  await expect(page.getByText('Eligiendo un diseño para Ana Prueba')).toBeVisible()
  await page.goto('/#/catalogo/aaron/molde')
  await expect(page.locator('.cinta-medidas')).toContainText('Medidas de Ana Prueba (3)', { timeout: 20_000 })
  const panel = page.locator('#h-medidas')
  await expect(panel.getByLabel(/^Contorno de pecho/)).toHaveValue('96.5')
  await expect(panel.getByLabel('Medidas de')).toHaveValue(/.+/)
  // Una medida cambiada en el molde se guarda en la clienta.
  await panel.getByLabel(/^Contorno de pecho/).fill('98')
  await panel.getByRole('button', { name: 'Guardar estas medidas en Ana Prueba' }).click()
  await expect(panel.getByText('Medidas guardadas en la clienta.')).toBeVisible()
  const { clientas } = await (await page.request.get('/api/clientas')).json()
  expect(clientas[0].tomas.at(-1).medidas.chest).toBe(980)

  // Tabla de tallas de la marca (en Mi taller): el molde muestra sus tallas en vez de XS–3XL.
  await page.goto('/#/mi-taller')
  const tabla = page.locator('.tabla-marca')
  await tabla.getByRole('button', { name: 'Empezar con XS a 3XL' }).click()
  // En el celular nada se sale de la pantalla (la tabla se desliza dentro de su caja).
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])).toEqual([info.project.name === 'movil' ? 390 : 1440, info.project.name === 'movil' ? 390 : 1440])
  await tabla.getByLabel('Nombre de la talla 1').fill('6')
  await tabla.getByRole('button', { name: 'Guardar tabla de tallas' }).click()
  await expect(tabla.getByText('Tabla de tallas guardada.')).toBeVisible()
  await page.goto('/#/catalogo/aaron/molde')
  const tallas = page.locator('.tallas-letras').first()
  await expect(tallas.getByRole('radio', { name: '6' })).toBeAttached({ timeout: 20_000 })
  await expect(tallas.getByRole('radio', { name: 'XS' })).toHaveCount(0)
  await expect(page.locator('.cinta-medidas small')).toHaveText('Tallas de tu marca (las cambias en Mi taller).')

  // Mis datos: la exportación trae a la clienta.
  const datos = await (await page.request.get('/api/me/export')).json()
  expect(datos.clientas.map((c: { nombre: string }) => c.nombre)).toEqual(['Ana Prueba'])
  expect(errors).toEqual([])
})
