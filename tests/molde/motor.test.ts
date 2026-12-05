import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { designs } from '@freesewing/collection'
import { COLORES_TALLAS, dibujar, legible, porDefecto, type Diccionario, type Disenho, type TextosDiseno } from '../../src/molde/motor.ts'
import { TALLAS } from '../../src/molde/tallas.ts'
import { DISENOS } from '../../src/molde/disenos.gen.ts'

const presets = JSON.parse(readFileSync('src/catalog/presets.json', 'utf8')) as { slug: string; parametrico: boolean; molde: boolean }[]
// Los diseños de FreeSewing; los propios tienen su test (tests/molde/vestido-bano.test.ts).
const slugs = presets.filter((p) => !p.parametrico).map((p) => p.slug)
const leer = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T
const en = (s: string) => leer<TextosDiseno>(`node_modules/@freesewing/${s}/i18n/en.json`)
const es = (s: string) => leer<TextosDiseno>(`catalog/i18n-es/${s}.json`)
const dic = (s: string): Diccionario => ({
  es: es(s),
  en: en(s),
  anotaciones: leer('catalog/i18n-es/plugin-annotations.json'),
  piezas: leer('catalog/i18n-es/_piezas.json'),
  opciones: leer('catalog/i18n-es/_opciones.json'),
})
const D = (s: string) => (designs as unknown as Record<string, Disenho>)[s]!
const talla = (id: string) => TALLAS.find((t) => t.id === id)!.medidas

/** Claves en orden, recursivo, y los placeholders de cada texto. */
const forma = (o: unknown, pre = ''): string[] =>
  o && typeof o === 'object'
    ? Object.entries(o).flatMap(([k, v]) => forma(v, `${pre}${k}/`))
    : [`${pre}${String(o).match(/\{\{\{?\s*\w+\s*\}?\}\}/g)?.join('') ?? ''}`]

describe('traducciones del molde', () => {
  it('cada diseño tiene su traducción con las mismas claves y placeholders que el original', () => {
    for (const s of slugs) expect(forma(es(s)), s).toEqual(forma(en(s)))
    expect(Object.keys(leer('catalog/i18n-es/plugin-annotations.json'))).toEqual(Object.keys(leer('node_modules/@freesewing/plugin-annotations/i18n/en.json')))
  })

  it('hay un cargador dinámico por cada diseño del catálogo', () => {
    expect(Object.keys(DISENOS).sort()).toEqual(presets.filter((p) => p.molde).map((p) => p.slug).sort())
  })
})

describe('motor del molde', () => {
  it('dibuja todos los diseños en una talla de muestra, en español y sin claves sueltas', () => {
    for (const s of slugs) {
      const r = dibujar(D(s), s, { measurements: talla('dama-M'), options: {}, sa: 10 }, dic(s))
      expect(r.ancho, s).toBeGreaterThan(10)
      expect(r.svg, s).not.toMatch(new RegExp(`>[^<]*\\b(${s}|plugin-annotations):[A-Za-z]`))
      expect(r.svg, s).toContain('xml:lang="es"')
      expect([...r.svg.matchAll(/<tspan[^>]*>\s*([a-z]+)\s*<\/tspan>/g)].map((m) => m[1]), `${s}: nombres cortos sin traducir`).toEqual([])
      expect([...r.svg.matchAll(/<tspan[^>]*>[^<]*?(?:^|[\s;>])([a-z]+[A-Z][A-Za-z]*)(?=[\s&<])/g)].map((m) => m[1]), s).toEqual([])
      // Cada pieza tiene su caja dentro del molde (sirve para imprimirla entera) y su nombre en español.
      expect(r.piezas.length, s).toBeGreaterThan(0)
      for (const p of r.piezas) {
        expect(r.svg, s).toContain(`id="${p.id}"`)
        expect(p.x, `${s} ${p.id}`).toBeGreaterThanOrEqual(-0.5)
        expect(p.y, `${s} ${p.id}`).toBeGreaterThanOrEqual(-0.5)
        expect(p.x + p.ancho, `${s} ${p.id}`).toBeLessThanOrEqual(r.ancho + 0.5)
        expect(p.y + p.alto, `${s} ${p.id}`).toBeLessThanOrEqual(r.alto + 0.5)
      }
    }
  }, 120_000)

  it('las opciones y el margen cambian el molde; las opciones vienen agrupadas', () => {
    const base = { measurements: talla('dama-M'), options: {}, sa: 10 }
    const a = dibujar(D('aaron'), 'aaron', base, dic('aaron'))
    const sinMargen = dibujar(D('aaron'), 'aaron', { ...base, sa: 0 }, dic('aaron'))
    const largo = dibujar(D('aaron'), 'aaron', { ...base, options: { lengthBonus: 0.5 } }, dic('aaron'))
    expect(sinMargen.svg).not.toBe(a.svg)
    expect(largo.alto).toBeGreaterThan(a.alto)
    expect(a.opciones.find((o) => o.nombre === 'lengthBonus')).toMatchObject({ tipo: 'pct', grupo: 'style', titulo: 'Largo adicional' })
    // Ninguna opción visible queda sin título en español (se heredan de su diseño base si hace falta).
    for (const s of slugs) {
      const ops = dibujar(D(s), s, base, dic(s)).opciones
      expect(ops.filter((o) => o.titulo === legible(o.nombre)).map((o) => o.nombre), s).toEqual([])
    }
    expect(a.svg).toMatch(/>Cortar /)
    expect(porDefecto(D('aaron')).lengthBonus).toBeCloseTo(0.1)
  })

  it('una talla más grande da un molde más grande', () => {
    const chica = dibujar(D('aaron'), 'aaron', { measurements: talla('dama-XS'), options: {}, sa: 10 }, dic('aaron'))
    const grande = dibujar(D('aaron'), 'aaron', { measurements: talla('dama-3XL'), options: {}, sa: 10 }, dic('aaron'))
    expect(grande.ancho).toBeGreaterThan(chica.ancho)
  })

  it('las opciones con menú condicional aparecen según otras opciones', () => {
    const base = { measurements: talla('dama-M'), sa: 10 }
    const conRib = dibujar(D('onyx'), 'onyx', { ...base, options: { legRibbing: true } }, dic('onyx')).opciones.map((o) => o.nombre)
    const sinRib = dibujar(D('onyx'), 'onyx', { ...base, options: { legRibbing: false } }, dic('onyx')).opciones.map((o) => o.nombre)
    expect(conRib).not.toContain('legHem')
    expect(sinRib).toContain('legHem')
  })
})

describe('tallas estándar', () => {
  it('de XS a 3XL, cada letra es igual o más grande que la anterior y todas tienen medidas', () => {
    for (const g of ['dama', 'caballero']) {
      const ls = TALLAS.filter((t) => t.grupo === g)
      expect(ls.map((t) => t.letra)).toEqual(['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'])
      const pechos = ls.map((t) => t.medidas.chest ?? 0)
      expect(pechos.every((p, i) => p > 0 && (i === 0 || p >= pechos[i - 1]!))).toBe(true)
      expect(new Set(pechos).size, g).toBe(7) // ninguna letra repite el mismo juego
    }
  })
})

describe('varias tallas superpuestas', () => {
  it('dibuja cada talla con su color y la principal en tinta', () => {
    const tallas = TALLAS.filter((t) => t.grupo === 'dama' && ['M', 'S', 'L'].includes(t.letra)).map((t) => ({ nombre: t.letra, medidas: t.medidas }))
    const r = dibujar(D('aaron'), 'aaron', { measurements: talla('dama-M'), options: {}, sa: 10, tallas }, dic('aaron'))
    const una = dibujar(D('aaron'), 'aaron', { measurements: talla('dama-M'), options: {}, sa: 10 }, dic('aaron'))
    expect(r.svg).toContain('talla-0')
    expect(r.svg).toContain('talla-2')
    expect(r.svg).not.toContain('talla-3')
    expect(r.svg).toContain(`.talla-1 path:not(.sa){stroke:${COLORES_TALLAS[1]}}`)
    expect((r.svg.match(/class="[^"]*talla-1"/g) ?? []).length).toBe((r.svg.match(/class="[^"]*talla-0"/g) ?? []).length)
    expect(r.alto).toBeGreaterThanOrEqual(una.alto)
    expect(r.piezas.map((p) => p.nombre)).toEqual(una.piezas.map((p) => p.nombre))
    for (const p of r.piezas) expect(p.x + p.ancho).toBeLessThanOrEqual(r.ancho + 0.5)
  })
})
