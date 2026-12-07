// Ficha desde una foto (3d): colores sin IA, croquis desde las coordenadas de Gemini y ficha válida con procedencia `ia`.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import i18n from 'i18next'
import app from '../../src/i18n/es-CO/app.json'
import type { AnalisisFoto } from '../../shared/schemas/analisis.ts'
import { AVIOS_IA, PROCESOS_IA, TELAS_IA } from '../../shared/schemas/analisis.ts'
import { tablaCostos } from '../../shared/schemas/costos.ts'
import { fichaDoc } from '../../shared/schemas/ficha.ts'
import { marca } from '../../shared/schemas/marca.ts'
import { plantilla as esquemaPlantilla } from '../../shared/schemas/plantilla.ts'
import type { Preset } from '../../src/catalog/buscar.ts'
import { coloresDeImagen } from '../../src/ficha/colores.ts'
import { actualizarFicha } from '../../src/ficha/desdePreset.ts'
import { croquisDeIa, fichaDesdeFoto } from '../../src/ficha/desdeFoto.ts'

const leer = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T
await i18n.init({ lng: 'es-CO', resources: { 'es-CO': { translation: app } }, interpolation: { escapeValue: false } })
const t = i18n.t.bind(i18n) as unknown as (k: string, o?: Record<string, unknown>) => string
const presets = leer<Preset[]>('src/catalog/presets.json')
const plantilla = (id: string) => esquemaPlantilla.parse(leer(`catalog/plantillas/${id}.json`))
const tabla = tablaCostos.parse(leer('catalog/costos/medellin.json'))
const laMarca = marca.parse({ nombre: 'Taller Uno', tallas: ['S', 'M', 'L'], colores: ['Negro'] })

/** Imagen sintética: fondo, y la "prenda" en el centro con dos colores (70 % / 30 %) y una sombra del primero. */
function imagen(fondo: number[], a: number[], b: number[]) {
  const w = 40
  const h = 40
  const px = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dentro = x >= 10 && x < 30 && y >= 5 && y < 35
      const c = !dentro ? fondo : y < 26 ? (x === 15 ? a.map((v) => v - 12) : a) : b
      px.set([...c, 255], (y * w + x) * 4)
    }
  return { px, w, h }
}

describe('colores de la foto sin IA', () => {
  it('ignora el fondo (blanco o de color) y une las sombras del mismo tono', () => {
    const blanco = imagen([250, 250, 250], [31, 95, 107], [255, 127, 80])
    // El primero mezcla la sombra (un tono apenas más oscuro), así que no es exacto.
    expect(coloresDeImagen(blanco.px, blanco.w, blanco.h)).toEqual([expect.stringMatching(/^#1[ef]5[ef]6[ab]$/), '#ff7f50'])
    const gris = imagen([120, 120, 120], [200, 30, 40], [20, 20, 20])
    const c = coloresDeImagen(gris.px, gris.w, gris.h)
    expect(c).toHaveLength(2)
    expect(c[0]).toMatch(/^#c[0-9a-f]1[0-9a-f]2[0-9a-f]$/)
  })

  it('sin prenda (todo fondo) no inventa colores', () => {
    const vacia = imagen([250, 250, 250], [250, 250, 250], [250, 250, 250])
    expect(coloresDeImagen(vacia.px, vacia.w, vacia.h)).toEqual([])
  })
})

const IA: AnalisisFoto = {
  tipo: 'vestido-de-bano',
  preset: 'vestido-bano-enterizo',
  opciones: { escote: 'v' },
  descripcion: 'Vestido de baño enterizo en lycra con escote en V.',
  specs: [
    { label: 'Escote', text: 'Elástico de baño con zigzag.', punto: [200, 400] },
    { label: 'Costados', text: 'Fileteado 4 hilos.' },
    { label: 'Pierna', text: 'Elástico con recubridora.', punto: [700, 800] },
  ],
  lupas: [{ box_2d: [100, 300, 300, 500], texto: 'Remate del tirante' }],
  tela: 'licra-bano',
  avios: [{ id: 'argollas', cantidad: 2 }],
  procesos: [],
  colores: [{ hex: '#1f5f6b', nombre: 'Azul petróleo' }],
}

describe('ficha desde la foto', () => {
  it('números y lupas desde las coordenadas 0–1000 de Gemini', () => {
    const c = croquisDeIa(IA, 1.5)
    expect(c.callouts).toEqual([
      { n: 1, x: 0.4, y: 0.2, lx: 0.2, ly: 0.2 },
      { n: 3, x: 0.8, y: 0.7, lx: 0.96, ly: 0.7 },
    ])
    // Caja de 0,2 × 0,2 en una foto vertical (alto = 1,5 × ancho): r = mitad del lado mayor (0,3 del ancho), relativo al ancho.
    expect(c.lupas).toEqual([{ letra: 'A', x: 0.4, y: 0.2, r: 0.15, texto: 'Remate del tirante' }])
  })

  it('con diseño: proyecto con molde; lo de la IA queda como sugerido y el molde no lo pisa', () => {
    const preset = presets.find((p) => p.slug === 'vestido-bano-enterizo')!
    const doc = fichaDesdeFoto({ ia: IA, plantilla: plantilla('vestido-de-bano'), preset, marca: laMarca, colores: IA.colores.map((c) => ({ ...c, deIa: true })), aspecto: 1.5, hoy: '2026-12-06', t, tabla })
    expect(fichaDoc.safeParse(doc).success).toBe(true)
    expect(doc.origen?.opciones.escote).toBe('v')
    expect(doc.avios?.at(-1)).toEqual({ nombre: 'Argollas y reguladores', cantidad: 2, unidad: 'un', precio: null })
    expect(doc.meta.descripcion).toBe(IA.descripcion)
    expect(doc.specs.map((s) => s.label)).toEqual(['Escote', 'Costados', 'Pierna'])
    expect(doc.variantes[0]?.base).toEqual({ color: 'Azul petróleo', codigo: '#1F5F6B', hilo: '' })
    expect(doc.procedencia).toMatchObject({ 'meta.descripcion': 'ia', specs: 'ia', croquis: 'ia', variantes: 'ia', plano: 'usuaria' })
    const tras = actualizarFicha(doc, { preset, plantilla: plantilla('vestido-de-bano'), talla: 'L', opciones: { escote: 'recto' }, t })
    expect(tras.specs).toEqual(doc.specs)
    expect(tras.croquis).toEqual(doc.croquis)
  })

  it('sin IA: sale de la plantilla del tipo, con la foto y sus colores HEX', () => {
    const doc = fichaDesdeFoto({ ia: null, plantilla: plantilla('falda'), marca: laMarca, colores: [{ hex: '#aa3344', nombre: '' }], aspecto: 1, hoy: '2026-12-06', t, tabla })
    expect(fichaDoc.safeParse(doc).success).toBe(true)
    expect(doc.origen).toBeUndefined()
    expect(doc.meta.tipoPrenda).toBe(plantilla('falda').nombre)
    expect(doc.specs.length).toBeGreaterThan(0)
    expect(doc.variantes[0]?.base).toEqual({ color: 'Negro', codigo: '#AA3344', hilo: '' })
    expect(doc.croquis).toEqual({ callouts: [], lupas: [] })
    expect(Object.values(doc.procedencia ?? {})).not.toContain('ia')
  })

  it('tela, avíos y procesos que la IA vio: de las listas cerradas, con el precio y la unidad de la tabla, sin duplicar', () => {
    const vio: AnalisisFoto = {
      ...IA, tipo: 'pantalon', preset: null, opciones: {}, specs: [], lupas: [],
      tela: 'indigo',
      avios: [{ id: 'boton-camisa', cantidad: 4 }, { id: 'cordon', cantidad: 1 }, { id: 'cremallera-20cm' }],
      procesos: ['bordado'],
    }
    const base = plantilla('pantalon')
    const doc = fichaDesdeFoto({ ia: vio, plantilla: base, marca: laMarca, colores: [], aspecto: 1, hoy: '2026-12-06', t, tabla })
    expect(fichaDoc.safeParse(doc).success).toBe(true)
    // Índigo de 174 cm en vez del dril de 160: los metros cubren la misma área.
    expect(doc.consumo?.[0]).toMatchObject({ material: 'Índigo 10,7 oz', precio: 'indigo', anchoCm: 174, metros: 1.04 })
    expect(base.consumo[0]).toMatchObject({ precio: 'dril-vulcano', metros: 1.13 }) // la plantilla no se toca
    const nuevos = doc.avios?.slice(base.avios.length)
    expect(nuevos).toEqual([
      { nombre: 'Botón camisero', cantidad: 4, unidad: 'un', precio: 'boton-camisa' },
      { nombre: 'Cordón de 3 a 5 mm', cantidad: null, unidad: 'm', precio: 'cordon' }, // por metro: no se adivina el largo
    ]) // la cremallera ya venía en la plantilla
    expect(doc.procesos).toEqual([{ nombre: 'Bordado de logo pequeño', cantidad: 1, precio: 'bordado' }])
    expect(doc.procedencia).toMatchObject({ consumo: 'ia', avios: 'ia', procesos: 'ia' })
  })

  it('las listas cerradas existen en la tabla con su categoría', () => {
    const cat = (id: string) => tabla.items.find((i) => i.id === id)?.categoria
    expect(TELAS_IA.every((id) => cat(id) === 'tela')).toBe(true)
    expect(AVIOS_IA.filter((id) => id !== 'argollas').every((id) => cat(id) === 'avio')).toBe(true)
    expect(PROCESOS_IA.every((id) => cat(id) === 'proceso')).toBe(true)
  })
})
