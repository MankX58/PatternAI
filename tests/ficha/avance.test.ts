// Medidor de avance (3c): cuenta lo que falta y lleva al campo.
import { describe, expect, it } from 'vitest'
import { nuevaFicha } from '../../shared/schemas/ficha.ts'
import { avance } from '../../src/ficha/avance.ts'

describe('avance de la ficha', () => {
  it('una ficha vacía arranca baja y lleva al primer campo', () => {
    const { pct, items } = avance(nuevaFicha(), false)
    expect(pct).toBeLessThan(40)
    expect(items.find((i) => !i.hecho)?.ir).toBe('f-meta-ficha')
  })
  it('llena, 100 %; una talla sin cantidad lleva a esa cantidad', () => {
    const d = nuevaFicha()
    Object.assign(d.meta, { ficha: 'VB-001', fecha: '2026-12-06', responsable: 'Ana', marca: 'M', linea: 'L', coleccion: 'C', tipoPrenda: 'T', descripcion: 'D' })
    d.tallas = [{ nombre: 'S', cantidad: 10 }, { nombre: 'M', cantidad: 12 }]
    d.variantes[0]!.base.color = 'Negro'
    d.specs = [{ label: 'Escote', text: 'Redondo' }]
    expect(avance(d, true).pct).toBe(100)
    d.tallas[1]!.cantidad = null
    const c = avance(d, true).items.find((i) => i.clave === 'cantidades')!
    expect(c).toMatchObject({ hecho: false, ir: 'f-cant-1' })
  })
})

describe('disposición del plano compuesto', () => {
  it('sin lupas el dibujo ocupa todo; con lupas deja la columna derecha y no se sale', async () => {
    const { ANCHO, ALTO, disposicion } = await import('../../src/ficha/componer.ts')
    const sola = disposicion(400, 285, 0)
    expect(sola.dibujo.w).toBeGreaterThan(ANCHO * 0.9)
    const con = disposicion(400, 285, 3)
    expect(con.lupas).toHaveLength(3)
    expect(con.dibujo.x + con.dibujo.w).toBeLessThan(Math.min(...con.lupas.map((l) => l.cx - l.r)))
    for (const l of con.lupas) {
      expect(l.cy + l.r).toBeLessThan(l.texto.y)
      expect(l.texto.y + l.texto.h).toBeLessThanOrEqual(ALTO)
      expect(l.texto.h).toBeGreaterThan(29 * 2) // al menos dos renglones de texto
    }
  })
})
