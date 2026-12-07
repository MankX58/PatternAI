// Operaciones con puntada, largo y minutos: lo que falta se estima con las plantillas, en la talla del molde.
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import i18n from 'i18next'
import app from '../../src/i18n/es-CO/app.json'
import { tablaCostos } from '../../shared/schemas/costos.ts'
import { nuevaFicha, type FichaDoc } from '../../shared/schemas/ficha.ts'
import { marca } from '../../shared/schemas/marca.ts'
import { plantilla as esquema, type Plantilla } from '../../shared/schemas/plantilla.ts'
import type { Preset } from '../../src/catalog/buscar.ts'
import { armarCosteo, escandallo } from '../../src/costos/escandallo.ts'
import { hojasCosto } from '../../src/costos/hojas.ts'
import { actualizarFicha, fichaDesdePreset } from '../../src/ficha/desdePreset.ts'
import { completarOperaciones, escalaTalla, faltan } from '../../src/ficha/operaciones.ts'

await i18n.init({ lng: 'es-CO', resources: { 'es-CO': { translation: app } }, interpolation: { escapeValue: false } })
const t = i18n.t.bind(i18n) as unknown as (k: string, o?: Record<string, unknown>) => string
const plantillas: Plantilla[] = readdirSync('catalog/plantillas').map((f) => esquema.parse(JSON.parse(readFileSync(`catalog/plantillas/${f}`, 'utf8'))))
const ri = plantillas.find((p) => p.id === 'ropa-interior')!
const presets = JSON.parse(readFileSync('src/catalog/presets.json', 'utf8')) as Preset[]
const tabla = tablaCostos.parse(JSON.parse(readFileSync('catalog/costos/medellin.json', 'utf8')))
const ctx = { plantillas, propia: ri }

// Una ficha de ropa interior de antes de la 3f: las operaciones solo traen nombre y máquina.
const viejas = (): NonNullable<FichaDoc['operaciones']> => ri.operaciones.map(({ operacion, maquina }) => ({ operacion, maquina }))

describe('completar operaciones', () => {
  it('ficha vieja: puntada, largo y minutos de la misma operación en la plantilla', () => {
    const ops = completarOperaciones(viejas(), ctx)
    expect(ops).toEqual(ri.operaciones)
    expect(ops.reduce((s, o) => s + (o.minutos ?? 0), 0)).toBeCloseTo(4.2, 6)
    expect(faltan(ops)).toBe(0)
  })

  it('nada que poner: la misma lista (el editor no guarda en bucle), y lo escrito no se toca', () => {
    const llenas = completarOperaciones(viejas(), ctx)
    expect(completarOperaciones(llenas, ctx)).toBe(llenas)
    const propias = viejas()
    propias[2]!.minutos = 2
    propias[2]!.puntada = '304'
    expect(completarOperaciones(propias, ctx)[2]).toMatchObject({ minutos: 2, largoCm: 110 })
  })

  it('el nombre se reconoce sin tildes ni mayúsculas, y también si está en otra plantilla', () => {
    const [a, b] = completarOperaciones([{ operacion: '  pegar RESORTE de pretina ', maquina: 'zigzag' }, { operacion: 'Pegar etiquetas', maquina: 'plana' }], ctx)
    expect(a).toMatchObject({ puntada: '304', largoCm: 70, minutos: 0.9 })
    expect(b).toMatchObject({ puntada: '301', largoCm: 8, minutos: 0.65 }) // de las plantillas de camiseta, buzo y leggings
  })

  it('una operación que no está en ninguna plantilla: sola, solo la puntada; con "Estimar", lo típico de esa máquina en la prenda', () => {
    const nueva = [{ operacion: 'Pegar encaje decorativo', maquina: 'zigzag' as const }]
    const sola = completarOperaciones(nueva, ctx)
    expect(sola[0]).toEqual({ ...nueva[0], puntada: '304' })
    expect(faltan(sola)).toBe(1)
    // En ropa interior la zigzag pega resortes de 110 y 70 cm en 1,2 y 0,9 min: la mediana.
    expect(completarOperaciones(sola, { ...ctx, tipicos: true })[0]).toMatchObject({ largoCm: 90, minutos: 1.05 })
    // Sin nombre (fila recién agregada) no se inventa nada.
    expect(completarOperaciones([{ operacion: '', maquina: 'plana' as const }], { ...ctx, tipicos: true })[0]).toEqual({ operacion: '', maquina: 'plana', puntada: '301' })
  })

  it('la fileteadora es de 4 hilos (514) si no se dice otra cosa', () => {
    expect(completarOperaciones([{ operacion: 'Unir piezas', maquina: 'fileteadora' as const }], ctx)[0]?.puntada).toBe('514')
  })
})

describe('largo en la talla del molde', () => {
  it('la talla M de la línea es 1; las otras, por busto, cintura y cadera; las medidas propias cuentan', () => {
    expect(escalaTalla(undefined)).toBe(1)
    expect(escalaTalla({ preset: 'uma', nombre: 'Uma', talla: 'M', opciones: {} })).toBe(1)
    expect(escalaTalla({ preset: 'bruce', nombre: 'Bruce', talla: 'M', linea: 'caballero', opciones: {} })).toBe(1)
    const s = escalaTalla({ preset: 'uma', nombre: 'Uma', talla: 'S', linea: 'dama', opciones: {} })
    const xl = escalaTalla({ preset: 'uma', nombre: 'Uma', talla: 'XL', linea: 'dama', opciones: {} })
    expect(s).toBeLessThan(1)
    expect(xl).toBeGreaterThan(1)
    const grande = escalaTalla({ preset: 'uma', nombre: 'Uma', talla: 'M', linea: 'dama', medidas: { chest: 1300, waist: 1200, seat: 1400 }, opciones: {} })
    expect(grande).toBeGreaterThan(xl)
    const ops = completarOperaciones(viejas(), { ...ctx, escala: xl })
    expect(ops[2]?.largoCm).toBe(Math.round(110 * xl))
    expect(ops[2]?.minutos).toBe(1.2) // los minutos son por prenda: no cambian con la talla
  })

  it('crear la ficha en talla XL lleva los largos a esa talla, y el proyecto los recalcula al cambiar de talla', () => {
    const base = { preset: presets.find((p) => p.slug === 'uma')!, plantilla: ri, opciones: {}, t }
    const laMarca = marca.parse({ nombre: 'Taller', responsable: 'Ana', coleccion: 'X', tallas: ['M'], colores: ['Negro'] })
    const xl = fichaDesdePreset({ ...base, marca: laMarca, talla: 'XL', linea: 'dama', hoy: '2026-12-07' })
    const k = escalaTalla(xl.origen)
    expect(xl.operaciones?.[3]).toMatchObject({ largoCm: Math.round(70 * k), minutos: 0.9 })
    const m = actualizarFicha(xl, { ...base, talla: 'M', linea: 'dama' })
    expect(m.operaciones).toEqual(ri.operaciones)
    const editada = { ...xl, procedencia: { ...xl.procedencia, operaciones: 'usuaria' as const } }
    expect(actualizarFicha(editada, { ...base, talla: 'M', linea: 'dama' }).operaciones).toEqual(xl.operaciones)
  })
})

describe('hoja Procesos', () => {
  it('lo que no cose con hilo lleva "—" en puntada y largo, y los minutos suman', () => {
    const doc = nuevaFicha()
    doc.operaciones = completarOperaciones(viejas(), ctx)
    const c = armarCosteo(doc, tabla, undefined, '2026-12-07')
    const procesos = hojasCosto(doc, escandallo(doc, c), c).find((h) => h.name === 'Procesos')!
    const filas = procesos.blocks[0]!.rows
    expect(filas[0]).toEqual([1, 'Pegar refuerzo de entrepierna', 'Fileteadora', '514', 25, 0.5])
    expect(filas[5]).toEqual([6, 'Presillar costados', 'Presilladora', '—', '—', 0.4])
    expect(escandallo(doc, c).confeccion.minutos).toBeCloseTo(4.2, 6)
  })
})
