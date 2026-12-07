import { expect, test } from 'vitest'
import { colorCss } from '../../src/ficha/colorCss.ts'

test('muestra de color: HEX, nombre común sin tildes ni mayúsculas, o nada', () => {
  expect(colorCss('Coral', '#F0766A')).toBe('#F0766A')
  expect(colorCss('', 'a1b2c3')).toBe('#A1B2C3') // en mayúsculas, como lo escribe la ficha
  expect(colorCss('Café', 'N01')).toBe('#6B4A32')
  expect(colorCss(' Azul Marino ', '')).toBe('#1B2A4A')
  expect(colorCss('Estampado tropical', 'E-12')).toBeNull()
})
