// Los pasos del molde se pliegan (solo uno abierto): abre el que se pide si está cerrado.
import type { Page } from '@playwright/test'

export async function abrirPaso(page: Page, nombre: 'Talla' | 'Diseño' | 'Margen de costura' | 'Imprimir') {
  const d = page.locator('.paso > details', { has: page.locator('summary.paso-titulo', { hasText: nombre }) })
  if (!(await d.evaluate((e: HTMLDetailsElement) => e.open))) await d.locator('summary.paso-titulo').click()
}
