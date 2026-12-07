import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { designs } from '@freesewing/collection'
import { dibujar, type Diccionario, type Disenho } from '../../src/molde/motor.ts'
import { TALLAS } from '../../src/molde/tallas.ts'
import { CELDA, Mesa, dRelleno, forma, ladoDoblez, metrosPorPrenda, puntosDe, svgTizada, tender, tizada, trazosDe, type Pt, type Tizada } from '../../src/molde/tizada.ts'
import { consumoConTizada, tallasDeFicha } from '../../src/ficha/tizadaFicha.ts'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'

const leer = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T
const dic = (s: string): Diccionario => ({
  es: leer(`catalog/i18n-es/${s}.json`),
  en: leer(`node_modules/@freesewing/${s}/i18n/en.json`),
  anotaciones: leer('catalog/i18n-es/plugin-annotations.json'),
  piezas: leer('catalog/i18n-es/_piezas.json'),
  opciones: leer('catalog/i18n-es/_opciones.json'),
})
const molde = (s: string, talla = 'dama-M') => {
  const r = dibujar((designs as unknown as Record<string, Disenho>)[s]!, s, { measurements: TALLAS.find((t) => t.id === talla)!.medidas, options: {}, sa: 10 }, dic(s))
  return { nombre: talla.split('-')[1]!, svg: r.svg, piezas: r.piezas, corte: r.corte, cantidad: 1 }
}
const rect = (w: number, h: number): Pt[][] => [[[0, 0], [w, 0], [w, h], [0, h], [0, 0]]]

/** Ninguna pieza pisa otra ni se sale de la tela: se vuelven a poner una por una en una mesa vacía. */
function sinChoques(t: Tizada) {
  const mesa = new Mesa(Math.round(t.anchoMm / t.celda))
  for (const p of t.piezas) {
    const x = Math.round(p.x / t.celda)
    const y = Math.round(p.y / t.celda)
    expect(x).toBeGreaterThanOrEqual(0)
    expect(x + p.forma.w).toBeLessThanOrEqual(mesa.ancho)
    expect(mesa.cabe(p.forma, x, y), `${p.pieza} (${p.talla})`).toBe(-1)
    mesa.poner(p.forma, x, y)
  }
}

describe('tizada', () => {
  it('lee los trazos del SVG: rectas, curvas y cierres', () => {
    const [a, b] = puntosDe('M 0,0 L 10,0 L 10,10 z M 5,5 C 5,10 10,10 10,5')
    expect(a).toEqual([[0, 0], [10, 0], [10, 10], [0, 0]])
    expect(b).toHaveLength(9) // el punto de partida + 8 tramos de la curva
    expect(b?.at(-1)).toEqual([10, 5])
  })

  it('el relleno de la pieza sigue su silueta: no se sale, llega al doblez y no une dos formas separadas', () => {
    const puntos = (d: string) => [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])])
    // Un triángulo: la cuadrícula de 5 mm se salía por la hipotenusa; el relleno no pasa de la línea.
    const tri = dRelleno({ trazos: [[[0, 0], [100, 0], [0, 200], [0, 0]]], x: 10, y: 20 })
    for (const [x, y] of puntos(tri)) expect((x! - 10) / 100 + (y! - 20) / 200).toBeLessThanOrEqual(1.001)
    // Media pieza al doblez (como las de FreeSewing): costura cerrada y margen abierto del lado del doblez. Se rellena el margen hasta el doblez.
    const media = puntos(dRelleno({ trazos: [[[0, 10], [90, 10], [90, 40], [0, 40], [0, 10]], [[0, 0], [100, 0], [100, 50], [0, 50]]], x: 0, y: 0 }))
    expect(Math.min(...media.map(([x]) => x!))).toBe(0)
    expect(Math.max(...media.map(([x]) => x!))).toBe(100)
    // Dos formas en la misma pieza con 20 mm entre ellas: dos rellenos, nada en medio.
    const dos = dRelleno({ trazos: [[[0, 0], [40, 0], [40, 50], [0, 50], [0, 0]], [[60, 0], [100, 0], [100, 50], [60, 50], [60, 0]]], x: 0, y: 0 })
    expect(dos.match(/M/g)).toHaveLength(2)
    expect(puntos(dos).some(([x]) => x! > 40 && x! < 60)).toBe(false)
  })

  it('pasa un contorno a la cuadrícula y lo rellena por dentro', () => {
    const f = forma(rect(100, 50))
    expect([f.w, f.h]).toEqual([100 / CELDA + 1, 50 / CELDA + 1])
    expect(f.filas.slice(0, 2)).toEqual([0, 100 / CELDA])
    expect(f.area).toBeGreaterThan(100 * 50)
    expect(f.area).toBeLessThan(100 * 50 * 1.25)
  })

  it('encaja las piezas por su contorno, no por su caja: dos triángulos van uno contra otro', () => {
    const tri: Pt[][] = [[[0, 0], [100, 0], [0, 200], [0, 0]]]
    const girado: Pt[][] = [[[100, 200], [0, 200], [100, 0], [100, 200]]]
    const items = [0, 1].map((ref) => ({ formas: [forma(tri), forma(girado)], ref }))
    const r = tender(items, Math.round(115 / CELDA))
    expect(r.sinLugar).toEqual([])
    // Por cajas serían 400 mm de largo; encajados, poco más de 200.
    expect(r.largo * CELDA).toBeLessThan(260)
  })

  it('no deja pasar una pieza más ancha que la tela', () => {
    const r = tender([{ formas: [forma(rect(200, 50))], ref: 'ancha' }, { formas: [forma(rect(50, 50))], ref: 'chica' }], Math.round(150 / CELDA))
    expect(r.sinLugar).toEqual(['ancha'])
    expect(r.puestas.map((p) => p.ref)).toEqual(['chica'])
  })

  it('el doblez del delantero de Aaron es su lado izquierdo (centro del frente)', () => {
    const m = molde('aaron')
    const delantero = m.piezas.find((p) => p.nombre === 'Delantero')!
    expect(ladoDoblez(trazosDe(m.svg, m.piezas).get(delantero.id)!)).toBe('izq')
  })

  it('tela abierta: todas las piezas, enteras, sin choques y con un consumo creíble', () => {
    const tallas = ['dama-S', 'dama-M', 'dama-L'].map((x) => molde('aaron', x))
    const t = tizada(tallas, { anchoMm: 1500, doblada: false, unSentido: false })
    // Por talla: delantero y espalda (desplegados), 2 ribetes de sisa y 1 de cuello.
    expect(t.piezas).toHaveLength(3 * 5)
    expect(t.sinLugar).toEqual([])
    sinChoques(t)
    const area = t.piezas.reduce((s, p) => s + p.forma.area, 0)
    expect(t.largoMm).toBeGreaterThanOrEqual(area / t.anchoMm)
    expect(t.aprovechamiento).toBeGreaterThan(0.4)
    expect(t.aprovechamiento).toBeLessThanOrEqual(1)
    expect(metrosPorPrenda(t)).toBeGreaterThan(0.3)
    expect(svgTizada(t, { doblez: 'Doblez', orillo: 'Orillo', titulo: 'Aaron' })).toContain(`width="${t.largoMm}mm"`)
  })

  it('tela doblada: las piezas al doblez van contra el doblez y las demás salen dobles', () => {
    const t = tizada([molde('aaron')], { anchoMm: 1500, doblada: true, unSentido: false })
    expect(t.anchoMm).toBe(750)
    expect(t.piezas).toHaveLength(4) // delantero, espalda, 1 ribete de sisa (sale doble) y el del cuello
    for (const p of t.piezas.filter((x) => x.pegada)) expect(p.x).toBe(0)
    expect(t.piezas.filter((x) => x.pegada).map((x) => x.pieza).sort()).toEqual(['Delantero', 'Espalda'])
    sinChoques(t)
  })

  it('con hilo horizontal en el molde, la pieza se acuesta para que el hilo vaya a lo largo de la tela', () => {
    const t = tizada([molde('sandy')], { anchoMm: 1600, doblada: false, unSentido: false })
    const pretina = t.piezas.find((p) => /pretina/i.test(p.pieza))!
    expect(pretina.forma.h).toBeGreaterThan(pretina.forma.w)
  })

  it('tela con sentido: ninguna pieza se gira', () => {
    const m = molde('aaron')
    const libre = tizada([m], { anchoMm: 1500, doblada: false, unSentido: false })
    const fija = tizada([m], { anchoMm: 1500, doblada: false, unSentido: true })
    expect(fija.largoMm).toBeGreaterThanOrEqual(libre.largoMm - 1e-9)
    sinChoques(fija)
  })
})

describe('tizada desde la ficha', () => {
  const doc = (tallas: FichaDoc['tallas'], origen?: Partial<NonNullable<FichaDoc['origen']>>) =>
    ({ tallas, origen: { preset: 'aaron', nombre: 'Aaron', talla: 'M', opciones: { necklineDrop: 0.2 }, ...origen } }) as unknown as FichaDoc

  it('una prenda de cada talla de la curva; las que no son XS–3XL se avisan', () => {
    const r = tallasDeFicha(doc([{ nombre: 's', cantidad: 2 }, { nombre: 'M', cantidad: 3 }, { nombre: 'XXXL', cantidad: 1 }, { nombre: 'Única', cantidad: 1 }, { nombre: 'L', cantidad: 0 }]), 'unisex', 'a medida')
    expect(r.tallas.map((x) => x.nombre)).toEqual(['S', 'M', '3XL'])
    expect(r.tallas.every((x) => x.cantidad === 1 && x.ajustes.sa === 10 && x.ajustes.options.necklineDrop === 0.2)).toBe(true)
    expect(r.sinMolde).toEqual(['Única'])
    expect(r.lote).toBe(7)
  })

  it('un proyecto a medida es una sola prenda con las medidas de la clienta', () => {
    const r = tallasDeFicha(doc([{ nombre: 'S', cantidad: null }], { medidas: { chest: 1000 } }), 'mujer', 'a medida')
    expect(r.tallas).toHaveLength(1)
    expect(r.tallas[0]?.nombre).toBe('a medida')
    expect(r.tallas[0]?.ajustes.measurements.chest).toBe(1000)
    expect(r.lote).toBeUndefined()
  })

  it('el consumo va a la fila de esa tela, con el ancho y una nota', () => {
    const t = tizada([molde('aaron')], { anchoMm: 1600, doblada: false, unSentido: false })
    const tr = (k: string, o?: Record<string, unknown>) => `${k}${o ? JSON.stringify(o) : ''}`
    const consumo = [{ material: 'Forro', anchoCm: 140, metros: 0.3 }, { material: 'Licra', anchoCm: 150, metros: 1, precio: 'licra-nylon' }]
    const r = consumoConTizada(consumo, t, 0.65, 160, tr)
    expect(r[0]).toEqual(consumo[0])
    expect(r[1]).toMatchObject({ material: 'Licra', anchoCm: 160, metros: 0.65, precio: 'licra-nylon' })
    expect(r[1]?.nota).toContain('tizada.nota')
    expect(consumoConTizada([], t, 0.65, 160, tr)[0]).toMatchObject({ material: 'Tela principal', metros: 0.65 })
  })
})
