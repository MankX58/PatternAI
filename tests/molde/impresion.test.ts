import { describe, expect, it } from 'vitest'
import { CABECERA_PLOTTER, HOLGURA, MARGEN, PAPELES, etiqueta, mosaico, planificar } from '../../src/molde/impresion.ts'
import { indice } from '../../src/molde/pdfMolde.ts'
import { pdf } from '../../src/molde/pdf.ts'
import type { Pieza } from '../../src/molde/motor.ts'

const pieza = (id: string, ancho: number, alto: number, x = 0, y = 0): Pieza => ({ id, nombre: id, x, y, ancho, alto })

describe('mosaico de una pieza grande', () => {
  it('cubre toda la caja con hojas del área útil y etiqueta fila-columna', () => {
    const m = mosaico(662, 690, 'carta')
    const { ancho, alto } = m.util
    expect(ancho).toBeCloseTo((m.horizontal ? PAPELES.carta.alto : PAPELES.carta.ancho) - 2 * MARGEN)
    expect(m.columnas * ancho).toBeGreaterThanOrEqual(662)
    expect(m.filas * alto).toBeGreaterThanOrEqual(690)
    expect((m.columnas - 1) * ancho).toBeLessThan(662)
    expect(m.hojas).toHaveLength(m.filas * m.columnas)
    expect(m.hojas[0]).toMatchObject({ etiqueta: 'A1', x: 0, y: 0 })
    expect(etiqueta(26, 0)).toBe('AA1')
  })
})

describe('plan de impresión por piezas', () => {
  it('cada pieza que cabe sale entera; las pequeñas comparten hoja sin encimarse', () => {
    const plan = planificar([pieza('a', 80, 100), pieza('b', 80, 100, 90), pieza('c', 150, 200, 0, 120)], 300, 400, 'carta')
    expect(plan).toHaveLength(2)
    expect(plan[0]?.colocadas.map((c) => c.pieza?.id)).toEqual(['a', 'b'])
    const [a, b] = plan[0]?.colocadas ?? []
    expect(b?.x).toBeCloseTo((a?.x ?? 0) + 80 + 2 * HOLGURA) // al lado, sin encimarse
    for (const p of plan)
      for (const c of p.colocadas) {
        expect(c.recorte.ancho).toBeCloseTo((c.pieza?.ancho ?? 0) + 2 * HOLGURA) // la pieza entera, no un trozo
        expect(c.x + c.recorte.ancho).toBeLessThanOrEqual(p.ancho - MARGEN + 1e-6)
        expect(c.y + c.recorte.alto).toBeLessThanOrEqual(p.alto - MARGEN + 1e-6)
      }
  })

  it('una pieza que solo cabe acostada va en hoja horizontal', () => {
    const [p] = planificar([pieza('larga', 240, 150)], 240, 150, 'a4')
    expect(p).toMatchObject({ ancho: 297, alto: 210 })
    expect(p?.tramo).toBeUndefined()
  })

  it('una pieza más grande que la hoja se reparte en hojas unibles que cubren toda la pieza', () => {
    const grande = pieza('espalda', 300, 500, 10, 20)
    const plan = planificar([pieza('chica', 50, 50), grande], 400, 600, 'carta')
    const tramos = plan.filter((p) => p.tramo)
    const m = mosaico(300 + 2 * HOLGURA, 500 + 2 * HOLGURA, 'carta')
    expect(tramos).toHaveLength(m.hojas.length)
    expect(tramos.map((p) => p.tramo?.etiqueta)).toEqual(m.hojas.map((h) => h.etiqueta))
    const area = tramos.reduce((s, p) => s + (p.colocadas[0]?.recorte.ancho ?? 0) * (p.colocadas[0]?.recorte.alto ?? 0), 0)
    expect(area).toBeCloseTo((300 + 2 * HOLGURA) * (500 + 2 * HOLGURA))
    expect(tramos[1]?.colocadas[0]?.recorte.x).toBeCloseTo(10 - HOLGURA + m.util.ancho) // A2 sigue justo donde termina A1
    expect(indice(plan, 2, { piezaEn: (n, p) => `${n} ${p}`, piezaUnida: (n, p, f, c) => `${n} ${p} ${f}x${c}` })).toEqual([
      'chica 2',
      `espalda 3–${1 + plan.length} ${m.filas}x${m.columnas}`,
    ])
  })

  it('plotter: una sola hoja con el molde entero y la cabecera', () => {
    const [p, ...resto] = planificar([pieza('a', 900, 1200)], 950, 1300, 'plotter')
    expect(resto).toEqual([])
    expect(p).toMatchObject({ ancho: 950 + 2 * MARGEN, alto: 1300 + 2 * MARGEN + CABECERA_PLOTTER })
    expect(p?.colocadas[0]?.recorte).toEqual({ x: 0, y: 0, ancho: 950, alto: 1300 })
  })
})

describe('PDF', () => {
  it('una página por imagen, con el tamaño exacto de la hoja y la tabla xref correcta', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
    const bytes = pdf([{ ancho: 215.9, alto: 279.4, jpeg, px: 10, py: 13 }, { ancho: 297, alto: 210, jpeg, px: 14, py: 10 }], 'Molde – talla M')
    const s = new TextDecoder('latin1').decode(bytes)
    expect(s.startsWith('%PDF-1.4')).toBe(true)
    expect(s.match(/\/Type \/Page\b/g)).toHaveLength(2)
    expect(s).toContain('/MediaBox [0 0 612 792]') // carta = 8,5 × 11 in
    expect(s).toContain('/MediaBox [0 0 841.89 595.276]') // A4 horizontal
    const xref = Number(/startxref\n(\d+)/.exec(s)?.[1])
    expect(s.slice(xref, xref + 4)).toBe('xref')
    // Cada desplazamiento de la tabla apunta al inicio de su objeto.
    const offsets = [...s.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]))
    offsets.forEach((o, i) => expect(s.startsWith(`${i + 1} 0 obj
`, o), String(i + 1)).toBe(true))
  })
})
