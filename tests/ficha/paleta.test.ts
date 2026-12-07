// Variantes de color: código, hilo y tela complementaria que salen solos del color, y la paleta de cada variante.
import { describe, expect, it } from 'vitest'
import i18n from 'i18next'
import app from '../../src/i18n/es-CO/app.json'
import { fichaDoc, nuevaFicha, type FichaDoc } from '../../shared/schemas/ficha.ts'
import { colorCss, hexDeNombre, hexValido } from '../../src/ficha/colorCss.ts'
import { colorComp, completarVariantes, paletaDe } from '../../src/ficha/paleta.ts'

await i18n.init({ lng: 'es-CO', resources: { 'es-CO': { translation: app } }, interpolation: { escapeValue: false } })
const t = i18n.t.bind(i18n) as unknown as (k: string, o?: Record<string, unknown>) => string

/** Vestido de baño con licra y forro, y los colores de la marca en las variantes 1 y 2. */
function ficha(): FichaDoc {
  const d = nuevaFicha()
  d.consumo = [
    { material: 'Licra de baño', anchoCm: 150, metros: 0.8 },
    { material: 'Forro de baño', anchoCm: 150, metros: 0.4 },
  ]
  d.variantes[0]!.base.color = 'Negro'
  d.variantes[1]!.base.color = 'Coral'
  d.procedencia = { variantes: 'marca' }
  return d
}

describe('colores por nombre', () => {
  it('nombres de tela, plurales, sin tildes, claro y oscuro; lo desconocido no se inventa', () => {
    expect(hexDeNombre('Negro')).toBe('#121212')
    expect(hexDeNombre('azul MARINO')).toBe('#1B2A4A')
    expect(hexDeNombre('Champaña')).toBe('#E8D7B4')
    expect(hexDeNombre('Rojos')).toBe('#C8312A')
    expect(hexDeNombre('Azul claro')).toMatch(/^#[0-9A-F]{6}$/)
    expect(hexDeNombre('Azul claro')).not.toBe(hexDeNombre('Azul'))
    expect(hexDeNombre('Estampado tropical')).toBeNull()
    expect(hexValido('#a1b')).toBe('#AA11BB')
    expect(hexValido('Ref. 4512')).toBeNull()
    expect(colorCss('Negro', '#0a0508')).toBe('#0A0508') // el HEX escrito gana
  })
})

describe('completar variantes', () => {
  it('código e hilo tono a tono de la base; forro negro con base oscura y piel con las demás', () => {
    const d = completarVariantes(ficha())
    expect(d.variantes[0]).toEqual({ base: { color: 'Negro', codigo: '#121212', hilo: 'Negro' }, comp: { color: 'Negro', codigo: '#121212', hilo: 'Negro' } })
    expect(d.variantes[1]).toEqual({ base: { color: 'Coral', codigo: '#F0766A', hilo: 'Coral' }, comp: { color: 'Piel', codigo: '#E0B99A', hilo: 'Coral' } })
    expect(d.variantes[2]).toEqual(nuevaFicha().variantes[2]) // sin color, nada
    expect(d.procedencia?.['variantes.1.comp.color']).toBe('regla')
    expect(fichaDoc.safeParse(d).success).toBe(true)
    expect(completarVariantes(d)).toBe(d) // nada más que poner: el mismo doc (sin guardar en bucle)
  })

  it('lo que llenó la regla sigue al color ("Azul" → "Azul marino"); lo escrito por la usuaria no se toca', () => {
    const d = ficha()
    d.variantes[0]!.base.color = 'Azul'
    const a = completarVariantes(d)
    expect(a.variantes[0]?.base.codigo).toBe('#2F5AA8')
    const b = completarVariantes({ ...a, variantes: a.variantes.map((v, i) => (i === 0 ? { ...v, base: { ...v.base, color: 'Azul marino' } } : v)) })
    expect(b.variantes[0]?.base).toEqual({ color: 'Azul marino', codigo: '#1B2A4A', hilo: 'Azul marino' })
    expect(b.variantes[0]?.comp.color).toBe('Negro') // marino es oscuro: forro negro

    const propia = structuredClone(b)
    propia.variantes[0]!.base.codigo = 'Ref. 4512'
    propia.procedencia = { ...propia.procedencia, 'variantes.0.base.codigo': 'usuaria' }
    propia.variantes[0]!.base.color = 'Verde'
    const c = completarVariantes(propia)
    expect(c.variantes[0]?.base).toEqual({ color: 'Verde', codigo: 'Ref. 4512', hilo: 'Verde' })
    // Vaciada a propósito: no se vuelve a llenar.
    propia.variantes[0]!.base.codigo = ''
    expect(completarVariantes(propia).variantes[0]?.base.codigo).toBe('')
  })

  it('fichas de antes y desde una foto: lo que ya traen queda, y lo vacío se llena', () => {
    const d = ficha()
    d.variantes[0]!.base = { color: 'Morado', codigo: '#47243B', hilo: '' }
    const c = completarVariantes(d)
    expect(c.variantes[0]?.base).toEqual({ color: 'Morado', codigo: '#47243B', hilo: 'Morado' })
    expect(c.variantes[0]?.comp.color).toBe('Negro') // #47243B es oscuro
  })

  it('sin tela complementaria no se llena esa fila; refuerzo blanco, rib tono a tono y contraste lo decide la marca', () => {
    const d = ficha()
    d.consumo = d.consumo!.slice(0, 1)
    expect(completarVariantes(d).variantes[0]?.comp).toEqual({ color: '', codigo: '', hilo: '' })
    const coral = { color: 'Coral', codigo: '', hilo: '' }
    expect(colorComp('Algodón para refuerzo', coral)).toBe('Blanco')
    expect(colorComp('Rib', coral)).toBe('Coral')
    expect(colorComp('Tela de contraste', coral)).toBe('')
    expect(colorComp('Forro', { color: 'Estampado', codigo: '', hilo: '' })).toBe('') // sin saber si es oscuro, no se adivina
  })
})

describe('paleta de la variante', () => {
  it('tela base, forro e hilo con nombre, HEX y uso; el mismo color va una vez con sus usos', () => {
    const d = completarVariantes(ficha())
    expect(paletaDe(d, 1, t)).toEqual({
      titulo: 'PALETA – VARIANTE 2',
      muestras: [
        { nombre: 'Coral', hex: '#F0766A', uso: 'licra de baño / hilo' },
        { nombre: 'Piel', hex: '#E0B99A', uso: 'forro de baño' },
      ],
    })
    expect(paletaDe(d, 0, t)?.muestras).toEqual([{ nombre: 'Negro', hex: '#121212', uso: 'licra de baño / forro de baño / hilo' }])
    expect(paletaDe(d, 2, t)).toBeNull()
  })

  it('una sola variante con color: "variante única"; el HEX escrito manda sobre el del nombre', () => {
    const d = ficha()
    d.variantes[1]!.base.color = ''
    d.variantes[0]!.base = { color: 'Morado', codigo: '#47243b', hilo: 'Plata' }
    const p = paletaDe(completarVariantes(d), 0, t)
    expect(p?.titulo).toBe('PALETA – VARIANTE ÚNICA')
    expect(p?.muestras.map((m) => [m.nombre, m.hex, m.uso])).toEqual([
      ['Morado', '#47243B', 'licra de baño'],
      ['Negro', '#121212', 'forro de baño'],
      ['Plata', '#C4C7CC', 'hilo'],
    ])
  })
})
