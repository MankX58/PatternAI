import { describe, expect, it } from 'vitest'
import { aMm, revisarCm } from '../../src/clientas/cm.ts'

describe('medidas en cm', () => {
  it('pasa cm con coma a mm y rechaza lo que está fuera de 1–300 cm', () => {
    expect(aMm({ waist: '76,5', seat: '' })).toEqual({ waist: 765 })
    expect(aMm({ waist: '900' })).toBeUndefined()
  })
  it('dice qué tiene mal cada medida y sugiere la que parece escrita en mm', () => {
    expect(revisarCm('')).toBeUndefined()
    expect(revisarCm('92,5')).toBeUndefined()
    expect(revisarCm('900')).toEqual({ tipo: 'alta', sugerencia: '90' })
    expect(revisarCm('925')).toEqual({ tipo: 'alta', sugerencia: '92,5' })
    expect(revisarCm('5000')).toEqual({ tipo: 'alta' })
    expect(revisarCm('0,5')).toEqual({ tipo: 'baja' })
    expect(revisarCm('noventa')).toEqual({ tipo: 'formato' })
  })
})
