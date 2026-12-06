// Ficha desde un preset (2h): todo lleno, válido para el servidor y con su procedencia.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { designs } from '@freesewing/collection'
import i18n from 'i18next'
import app from '../../src/i18n/es-CO/app.json'
import { fichaDoc } from '../../shared/schemas/ficha.ts'
import { marca } from '../../shared/schemas/marca.ts'
import { plantilla as esquemaPlantilla } from '../../shared/schemas/plantilla.ts'
import type { Preset } from '../../src/catalog/buscar.ts'
import { APROVECHAMIENTO, actualizarFicha, consumoDesdeMolde, fichaDesdePreset } from '../../src/ficha/desdePreset.ts'
import { dibujar, type Diccionario, type Disenho } from '../../src/molde/motor.ts'
import VB from '../../src/molde/propios/vestido-bano-enterizo.ts'
import { croquisDe, planoVestidoBano } from '../../src/planos/vestido-bano.ts'
import { TALLAS } from '../../src/molde/tallas.ts'

const leer = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T
await i18n.init({ lng: 'es-CO', resources: { 'es-CO': { translation: app } }, interpolation: { escapeValue: false } })
const t = i18n.t.bind(i18n) as unknown as (k: string, o?: Record<string, unknown>) => string
const presets = leer<Preset[]>('src/catalog/presets.json')
const preset = (s: string) => presets.find((p) => p.slug === s)!
const plantilla = (id: string) => esquemaPlantilla.parse(leer(`catalog/plantillas/${id}.json`))
const dic = (s: string, en = true): Diccionario => ({
  es: leer(`catalog/i18n-es/${s}.json`),
  en: en ? leer(`node_modules/@freesewing/${s}/i18n/en.json`) : {},
  anotaciones: leer('catalog/i18n-es/plugin-annotations.json'),
  piezas: leer('catalog/i18n-es/_piezas.json'),
  opciones: leer('catalog/i18n-es/_opciones.json'),
})
const M = TALLAS.find((x) => x.id === 'dama-M')!.medidas
const laMarca = marca.parse({ nombre: 'Taller Uno', responsable: 'Ana', coleccion: 'Verano 2027', tallas: ['S', 'M', 'L', 'XL'], colores: ['Negro', 'Coral'] })

describe('ficha desde un preset', () => {
  it('vestido de baño: encabezado, plano, corte y consumo sin escribir nada', () => {
    const opciones = { escote: 'v', tirante: 'halter', espalda: 'u', pierna: 'alta' } as const
    const molde = dibujar(VB as Disenho, 'vestido-bano-enterizo', { measurements: M, options: opciones, sa: 10 }, dic('vestido-bano-enterizo', false))
    const { callouts } = planoVestidoBano(opciones)
    const detalles = ['Escote: En V', 'Tirantes: Halter']
    const doc = fichaDesdePreset({ preset: preset('vestido-bano-enterizo'), plantilla: plantilla('vestido-de-bano'), marca: laMarca, talla: 'M', opciones, callouts, croquis: croquisDe(callouts), detalles, molde, hoy: '2026-12-05', t })

    expect(fichaDoc.safeParse(doc).success).toBe(true)
    expect(doc.meta).toMatchObject({ marca: 'Taller Uno', responsable: 'Ana', coleccion: 'Verano 2027', fecha: '2026-12-05', tipoPrenda: 'Vestido de baño', linea: 'Beachwear - Femenino' })
    expect(doc.meta.descripcion).toMatch(/^Vestido de baño enterizo clásico\. .* Escote: En V; Tirantes: Halter\.$/)
    expect(doc.tallas.map((x) => x.nombre)).toEqual(['S', 'M', 'L', 'XL'])
    expect(doc.variantes.map((v) => v.base.color)).toEqual(['Negro', 'Coral', ''])
    expect(doc.specs[0]?.label).toBe('Escote en V')
    expect(doc.specs.length).toBeLessThanOrEqual(12)
    // Sin zonas repetidas: el plano ya nombra el escote y las piernas.
    expect(doc.specs.map((s) => s.label)).not.toContain('Escote y sisas')
    expect(doc.specs.map((s) => s.label)).toContain('Tela')
    expect(doc.corte?.find((c) => c.pieza === 'Delantero' && c.material === 'forro')?.como).toContain('al doblez')
    expect(doc.consumo?.map((c) => c.material)).toEqual(['Tela principal', 'Forro'])
    // Un enterizo en talla M gasta algo entre 30 cm y 1 m de licra de 150 cm.
    expect(doc.consumo?.[0]?.metros).toBeGreaterThan(0.3)
    expect(doc.consumo?.[0]?.metros).toBeLessThan(1)
    expect(doc.origen).toEqual({ preset: 'vestido-bano-enterizo', nombre: 'Vestido de baño enterizo clásico', talla: 'M', opciones })
    // Los números del plano quedan en el croquis, uno por cada especificación del plano y en su sitio (0–1).
    expect(doc.croquis?.callouts.map((c) => c.n)).toEqual(callouts.map((c) => c.n))
    expect(doc.croquis?.callouts.every((c) => [c.x, c.y, c.lx, c.ly].every((v) => v >= 0 && v <= 1))).toBe(true)
    expect(doc.croquis?.lupas).toEqual([])
    expect(doc.procedencia).toMatchObject({ 'meta.marca': 'marca', 'meta.descripcion': 'regla', specs: 'preset', corte: 'molde', consumo: 'molde', operaciones: 'plantilla' })
  })

  it('un diseño de FreeSewing sin plano paramétrico usa las especificaciones de su plantilla', () => {
    const molde = dibujar(designs.aaron as unknown as Disenho, 'aaron', { measurements: M, options: {}, sa: 10 }, dic('aaron'))
    const doc = fichaDesdePreset({ preset: preset('aaron'), plantilla: plantilla('camiseta-top'), marca: laMarca, talla: 'M', opciones: {}, molde, hoy: '2026-12-05', t })
    expect(fichaDoc.safeParse(doc).success).toBe(true)
    expect(doc.specs).toEqual(plantilla('camiseta-top').specs)
    expect(doc.corte?.length).toBeGreaterThan(0)
    expect(doc.consumo?.[0]?.metros).toBeGreaterThan(0)
    expect(doc.procedencia?.specs).toBe('plantilla')
  })

  it('el consumo sale del área de las piezas, al doblez cuenta doble', () => {
    const base = [{ material: 'Tela', anchoCm: 100, metros: 1 }]
    const pieza = { id: 'p', nombre: 'P', x: 0, y: 0, ancho: 500, alto: 850 } // 0,425 m² = 0,5 m de tela de 1 m ÷ 0,85
    const una = consumoDesdeMolde([{ pieza: 'P', hilo: true, materiales: [{ material: 'tela', cantidad: 1, espejo: false, doblez: false, sesgo: false }] }], [pieza], base, t)
    expect(una[0]?.metros).toBeCloseTo((0.425 / APROVECHAMIENTO), 2)
    const doblez = consumoDesdeMolde([{ pieza: 'P', hilo: true, materiales: [{ material: 'tela', cantidad: 1, espejo: false, doblez: true, sesgo: false }] }], [pieza], base, t)
    expect(doblez[0]?.metros).toBeCloseTo(1, 2)
  })

  it('al ajustar el molde del proyecto se recalcula lo automático y se respeta lo editado (2i)', () => {
    const vb = (o: Record<string, string>, medidas = M) => dibujar(VB as Disenho, 'vestido-bano-enterizo', { measurements: medidas, options: o, sa: 10 }, dic('vestido-bano-enterizo', false))
    const base = { preset: preset('vestido-bano-enterizo'), plantilla: plantilla('vestido-de-bano'), t }
    const antes = fichaDesdePreset({ ...base, marca: laMarca, talla: 'M', opciones: {}, molde: vb({}), detalles: ['Pierna: Clásica'], hoy: '2026-12-05' })
    // La usuaria reescribió las especificaciones a mano.
    const editada = { ...antes, specs: [{ label: 'Escote', text: 'A mi manera' }], procedencia: { ...antes.procedencia, specs: 'usuaria' as const } }
    const medidas = { ...M, seat: (M.seat ?? 1000) + 80 }
    const despues = actualizarFicha(editada, { ...base, talla: 'M', linea: 'dama', opciones: { pierna: 'short' }, medidas, molde: vb({ pierna: 'short' }, medidas), detalles: ['Pierna: Tipo short'] })

    expect(despues.specs).toEqual([{ label: 'Escote', text: 'A mi manera' }])
    expect(despues.procedencia?.specs).toBe('usuaria')
    expect(despues.meta.descripcion).toMatch(/Pierna: Tipo short\.$/)
    expect(despues.meta.marca).toBe('Taller Uno')
    expect(despues.tallas).toEqual(antes.tallas)
    expect(despues.consumo?.[0]?.metros).toBeGreaterThanOrEqual(antes.consumo?.[0]?.metros ?? 0)
    expect(despues.origen).toMatchObject({ talla: 'M', linea: 'dama', opciones: { pierna: 'short' }, medidas: { seat: medidas.seat } })
    expect(fichaDoc.safeParse(despues).success).toBe(true)
  })
})
