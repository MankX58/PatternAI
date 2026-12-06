import { describe, expect, it } from 'vitest'
import { conToma, ultimas } from '../../shared/schemas/clienta.ts'
import { TALLAS, buscarTalla, tallasDe } from '../../src/molde/tallas.ts'
import { tallasDeFicha } from '../../src/ficha/tizadaFicha.ts'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'

describe('tabla de tallas de la marca (4c)', () => {
  const tabla = { linea: 'dama' as const, tallas: [{ nombre: '8', medidas: { chest: 880, waist: 700 } }, { nombre: '10', medidas: { chest: 940 } }, { nombre: '8', medidas: {} }, { nombre: 'M', medidas: {} }] }

  it('reemplaza las tallas estándar de su línea, en el orden de la tabla y sin repetidas', () => {
    const lista = tallasDe(tabla)
    expect(lista.filter((x) => x.grupo === 'dama').map((x) => x.letra)).toEqual(['8', '10', 'M'])
    expect(lista.filter((x) => x.grupo === 'caballero')).toEqual(TALLAS.filter((x) => x.grupo === 'caballero'))
    expect(lista.every((x) => x.grupo === 'caballero' || x.marca)).toBe(true)
    expect(tallasDe(undefined)).toBe(TALLAS)
  })

  it('las medidas escritas mandan; las demás salen de la muestra más cercana por busto', () => {
    const [ocho, diez, m] = tallasDe(tabla)
    expect(ocho?.medidas.chest).toBe(880)
    expect(ocho?.medidas.waist).toBe(700)
    expect(ocho?.medidas.hpsToWaistBack).toBeGreaterThan(300) // de la muestra
    expect(diez?.medidas.chest).toBe(940)
    // Sin busto escrito: la estándar del mismo nombre.
    expect(m?.medidas).toEqual(TALLAS.find((x) => x.id === 'dama-M')?.medidas)
  })

  it('una talla que ya no está en la tabla cae en la del medio de su línea', () => {
    const lista = tallasDe(tabla)
    expect(buscarTalla(lista, 'dama-10')?.letra).toBe('10')
    expect(buscarTalla(lista, 'dama-XS')?.letra).toBe('M')
    expect(buscarTalla(tallasDe({ linea: 'dama', tallas: [{ nombre: '6', medidas: {} }, { nombre: '8', medidas: {} }, { nombre: '10', medidas: {} }] }), 'dama-S')?.letra).toBe('8')
    expect(buscarTalla(lista, 'caballero-L')?.id).toBe('caballero-L')
  })

  it('la tizada de la ficha usa las tallas de la marca', () => {
    const doc = { tallas: [{ nombre: '8', cantidad: 2 }, { nombre: '10', cantidad: 1 }, { nombre: 'S', cantidad: 1 }], origen: { preset: 'aaron', nombre: 'Aaron', talla: '8', linea: 'dama', opciones: {} } } as unknown as FichaDoc
    const r = tallasDeFicha(doc, 'mujer', 'a medida', tallasDe(tabla))
    expect(r.tallas.map((x) => x.nombre)).toEqual(['8', '10'])
    expect(r.tallas[0]?.ajustes.measurements.chest).toBe(880)
    expect(r.sinMolde).toEqual(['S'])
  })
})

describe('tomas de medidas de una clienta', () => {
  it('la toma de hoy reemplaza la de hoy y se guardan las 30 más recientes', () => {
    const tomas = Array.from({ length: 30 }, (_, i) => ({ fecha: `2026-01-${String(i + 1).padStart(2, '0')}`, medidas: { chest: 900 + i } }))
    const r = conToma(tomas, { chest: 1000 }, '2026-12-06')
    expect(r).toHaveLength(30)
    expect(r[0]?.fecha).toBe('2026-01-02')
    expect(ultimas({ tomas: r })).toEqual({ chest: 1000 })
    expect(conToma(r, { chest: 1010 }, '2026-12-06').filter((x) => x.fecha === '2026-12-06')).toEqual([{ fecha: '2026-12-06', medidas: { chest: 1010 } }])
    expect(ultimas({ tomas: [] })).toEqual({})
  })
})
