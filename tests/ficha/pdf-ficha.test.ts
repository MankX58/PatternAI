// PDF de la ficha (3k): los valores salen como en el Excel (moneda sin decimales, con dos, o número con coma).
import { describe, expect, it } from 'vitest'
import { mostrar } from '../../src/ficha/pdfFicha.ts'

describe('mostrar', () => {
  it('formatea como las celdas del Excel', () => {
    expect(mostrar(32900, 'money')).toBe('$ 32.900')
    expect(mostrar({ f: 'C5*D5', v: 17108.4 }, 'money')).toBe('$ 17.108')
    expect(mostrar(0.0123, 'money2')).toBe('$ 0,01')
    expect(mostrar(0.624, 'number')).toBe('0,624')
    expect(mostrar({ f: 'X', v: 215798, money: true }, 'number')).toBe('$ 215.798')
    expect(mostrar(null, 'money')).toBe('')
    expect(mostrar('Lo pone la marca')).toBe('Lo pone la marca')
  })
})
