import { expect, test } from 'vitest'
import { colorCss } from '../../src/ficha/colorCss.ts'

test('muestra de color: HEX, nombre común sin tildes ni mayúsculas, o nada', () => {
  expect(colorCss('Coral', '#F0766A')).toBe('#F0766A')
  expect(colorCss('', 'a1b2c3')).toBe('#a1b2c3')
  expect(colorCss('Café', 'N01')).toBe('#6b4a32')
  expect(colorCss(' Azul Marino ', '')).toBe('#1b2a4a')
  expect(colorCss('Estampado tropical', 'E-12')).toBeNull()
})
