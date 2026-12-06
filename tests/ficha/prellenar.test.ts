// Menos datos que escribir (3e): número por tipo y datos de la última ficha, sin pisar lo que ya trae la ficha.
import { describe, expect, it } from 'vitest'
import { fichaDoc, nuevaFicha } from '../../shared/schemas/ficha.ts'
import { prellenar, siguienteNumero, type Anterior } from '../../src/ficha/prellenar.ts'

const meta = (m: Partial<Anterior['meta']>): Anterior['meta'] => ({ ...nuevaFicha().meta, ...m })

describe('número de ficha por tipo', () => {
  it('sigue al mayor de su prefijo, con 3 cifras, sin mirar otros prefijos', () => {
    expect(siguienteNumero('VB', [])).toBe('VB-001')
    expect(siguienteNumero('VB', ['VB-002', 'vb-010 (copia)', 'CA-050', 'VB-xx', ''])).toBe('VB-011')
    expect(siguienteNumero('FA', ['FA-999'])).toBe('FA-1000')
  })
})

describe('prellenar una ficha nueva', () => {
  const fichas: Anterior[] = [
    { meta: meta({ ficha: 'CA-003', tipoPrenda: 'Camisa', coleccion: 'Oficina', linea: 'Formal' }), tallas: [{ nombre: 'M', cantidad: 5 }] },
    { meta: meta({ ficha: 'VB-004', tipoPrenda: 'Vestido de baño', coleccion: 'Verano 2027', responsable: 'Ana', marca: 'Taller Uno' }), tallas: [{ nombre: 'S', cantidad: 12 }, { nombre: 'M', cantidad: 18 }] },
  ]

  it('mismo tipo primero: número, fecha, colección, responsable y la curva con cantidades', () => {
    const doc = nuevaFicha()
    doc.meta.tipoPrenda = 'Vestido de baño'
    doc.meta.marca = 'Mi marca'
    const p = prellenar(doc, 'VB', fichas, '2026-12-06')
    expect(fichaDoc.safeParse(p).success).toBe(true)
    expect(p.meta).toMatchObject({ ficha: 'VB-005', fecha: '2026-12-06', marca: 'Mi marca', coleccion: 'Verano 2027', responsable: 'Ana', linea: '' })
    expect(p.tallas).toEqual([{ nombre: 'S', cantidad: 12 }, { nombre: 'M', cantidad: 18 }])
    expect(p.procedencia).toEqual({ 'meta.ficha': 'regla', 'meta.fecha': 'regla', 'meta.coleccion': 'anterior', 'meta.responsable': 'anterior', tallas: 'anterior' })
    expect(doc.meta.ficha).toBe('') // no cambia la de entrada
  })

  it('otro tipo: la más reciente; sin fichas, solo número y fecha', () => {
    const p = prellenar(nuevaFicha(), 'FT', fichas, '2026-12-06')
    expect(p.meta).toMatchObject({ ficha: 'FT-001', coleccion: 'Oficina', linea: 'Formal' })
    const vacia = prellenar(nuevaFicha(), 'FT', [], '2026-12-06')
    expect(vacia.tallas).toEqual(nuevaFicha().tallas)
    expect(vacia.procedencia).toEqual({ 'meta.ficha': 'regla', 'meta.fecha': 'regla' })
  })

  it('no pisa lo que la ficha ya trae ni copia tallas sin cantidades', () => {
    const doc = nuevaFicha()
    doc.meta.ficha = 'VB-777'
    doc.meta.fecha = '2026-01-01'
    const sinCantidades: Anterior[] = [{ meta: meta({ ficha: 'X' }), tallas: [{ nombre: 'XS', cantidad: null }] }]
    const p = prellenar(doc, 'VB', sinCantidades, '2026-12-06')
    expect(p.meta.ficha).toBe('VB-777')
    expect(p.meta.fecha).toBe('2026-01-01')
    expect(p.tallas).toEqual(doc.tallas)
  })
})
