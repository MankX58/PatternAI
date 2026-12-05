import { describe, expect, it } from 'vitest'
import { CUADRO_PRUEBA, MARGEN, PAPELES, documentoImpresion, etiqueta, mosaico } from '../../src/molde/impresion.ts'

const textos = {
  titulo: 'Molde de prueba',
  detalles: ['Talla M'],
  armado: 'Orden',
  prueba: '5 × 5 cm',
  instrucciones: ['Imprime al 100 %'],
  hoja: (e: string, n: number, t: number) => `Hoja ${e} (${n} de ${t})`,
}

describe('mosaico de impresión', () => {
  it('cubre todo el molde con hojas del área útil y etiqueta fila-columna', () => {
    const m = mosaico(662, 690, 'carta')
    const { ancho, alto } = m.util
    expect(ancho).toBeCloseTo((m.horizontal ? PAPELES.carta.alto : PAPELES.carta.ancho) - 2 * MARGEN)
    expect(m.columnas * ancho).toBeGreaterThanOrEqual(662)
    expect(m.filas * alto).toBeGreaterThanOrEqual(690)
    expect((m.columnas - 1) * ancho).toBeLessThan(662) // sin columnas vacías
    expect(m.hojas).toHaveLength(m.filas * m.columnas)
    expect(m.hojas[0]).toMatchObject({ etiqueta: 'A1', x: 0, y: 0 })
    expect(m.hojas.at(-1)?.etiqueta).toBe(etiqueta(m.filas - 1, m.columnas - 1))
  })

  it('elige la orientación que gasta menos hojas y A4 es distinto de carta', () => {
    const ancho = mosaico(240, 100, 'carta') // cabe en una hoja horizontal (útil 259 × 196 mm)
    expect(ancho.horizontal).toBe(true)
    expect(ancho.hojas).toHaveLength(1)
    expect(mosaico(100, 100, 'a4').hojas).toHaveLength(1)
    expect(etiqueta(26, 0)).toBe('AA1')
  })

  it('el documento tiene la página del papel, el cuadro de prueba de 5 cm y una página por hoja', () => {
    const html = documentoImpresion('blob:molde', 662, 690, 'a4', textos)
    const m = mosaico(662, 690, 'a4')
    expect(html).toContain(`@page{size:${m.hoja.ancho}mm ${m.hoja.alto}mm;margin:0}`)
    expect(html).toContain(`.prueba{width:${CUADRO_PRUEBA}mm;height:${CUADRO_PRUEBA}mm`)
    expect(html.match(/data-hoja="/g)).toHaveLength(m.hojas.length)
    // La hoja B2 muestra el molde desplazado justo un área útil a la izquierda y hacia arriba.
    const b2 = /data-hoja="B2"[\s\S]*?<img [^>]*style="([^"]*)"/.exec(html)?.[1] ?? ''
    expect(b2).toContain(`left:${-Math.round(m.util.ancho * 100) / 100}mm`)
    expect(b2).toContain(`top:${-Math.round(m.util.alto * 100) / 100}mm`)
    expect(b2).toContain('width:662mm')
    expect(html).toContain('Hoja B2 (')
    expect(html).not.toContain('<script')
  })

  it('escapa los textos', () => {
    expect(documentoImpresion('blob:x', 10, 10, 'carta', { ...textos, titulo: '<b>"x"</b>' })).toContain('&lt;b&gt;&quot;x&quot;&lt;/b&gt;')
  })
})
