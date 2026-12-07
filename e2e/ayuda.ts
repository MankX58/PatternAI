// Ayudas para el editor de la ficha (UI_AUDIT E-02): tres partes en pestañas, menú "Descargar" y menú "Más".
import type { Page } from '@playwright/test'

/** El autoguardado terminó. El estado de la barra no es una región viva: solo se anuncian los errores (E-03). */
export const guardado = (page: Page) => page.locator('.barra-ficha .estado[data-estado="guardado"]')

export const parte = (page: Page, nombre: 'La ficha' | 'Corte y costos' | 'Compartir') => page.getByRole('tab', { name: new RegExp(`^${nombre}`) }).click() // el de costos lleva el costo en su nombre

/** Abre "Descargar", elige qué bajar y devuelve la descarga. */
export async function descargar(page: Page, que: 'Excel' | 'PDF en A4' | 'PDF en carta') {
  await page.getByRole('button', { name: 'Descargar', exact: true }).click()
  const [d] = await Promise.all([page.waitForEvent('download'), page.locator('#menu-descargar').getByRole('button', { name: que, exact: true }).click()])
  return d
}

export async function mas(page: Page, accion: 'Duplicar para una variante' | 'Borrar ficha') {
  await page.getByRole('button', { name: 'Más acciones' }).click()
  await page.locator('#menu-mas').getByRole('button', { name: accion }).click()
}
