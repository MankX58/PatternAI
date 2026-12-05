// Molde propio del vestido de baño enterizo (2f): dibuja con todas las opciones y las piezas se pueden coser.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import VB from '../../src/molde/propios/vestido-bano-enterizo.ts'
import { OPCIONES } from '../../src/planos/vestido-bano.ts'
import { dibujar, type Diccionario, type Disenho, type TextosDiseno } from '../../src/molde/motor.ts'
import { TALLAS } from '../../src/molde/tallas.ts'

const D = VB as Disenho
const SLUG = 'vestido-bano-enterizo'
const leer = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T
const es = leer<TextosDiseno>(`catalog/i18n-es/${SLUG}.json`)
const dic: Diccionario = { es, en: {}, anotaciones: leer('catalog/i18n-es/plugin-annotations.json'), piezas: leer('catalog/i18n-es/_piezas.json'), opciones: leer('catalog/i18n-es/_opciones.json') }
const talla = (id: string) => TALLAS.find((t) => t.id === id)?.medidas ?? {}

type Punto = { x: number; y: number }
type Parte = { points: Record<string, Punto>; paths: Record<string, { length(): number }> }
/** Dibuja y devuelve las partes de FreeSewing para medir. */
function partes(options: object, medidas = talla('dama-M')): Record<string, Parte> {
  const p = new (D as unknown as new (s: object) => { draft(): void; parts: Record<string, Parte>[] })({ measurements: medidas, options, sa: 0 })
  p.draft()
  const r = p.parts[0] ?? {}
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k.replace(`${SLUG}.`, ''), v]))
}
const dist = (a?: Punto, b?: Punto) => Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0))

describe('vestido de baño enterizo (molde propio)', () => {
  it('dibuja todas las combinaciones de escote, tirante, espalda y pierna, en español', () => {
    for (const escote of OPCIONES.escote)
      for (const tirante of OPCIONES.tirante)
        for (const espalda of OPCIONES.espalda)
          for (const pierna of OPCIONES.pierna) {
            const r = dibujar(D, SLUG, { measurements: talla('dama-M'), options: { escote, tirante, espalda, pierna }, sa: 10 }, dic)
            const caso = `${escote} ${tirante} ${espalda} ${pierna}`
            expect(r.errores, caso).toEqual([])
            expect(r.svg, caso).not.toMatch(/NaN|vestido-bano-enterizo:/)
            expect(r.piezas.map((p) => p.nombre), caso).toEqual(['Delantero', 'Espalda', 'Forro de entrepierna', 'Tirante'])
          }
  })

  it('las costuras que se unen miden lo mismo: costados y entrepierna', () => {
    for (const pierna of OPCIONES.pierna) {
      const { front, back } = partes({ pierna })
      const f = front?.points ?? {}
      const e = back?.points ?? {}
      expect(dist(f.fAxila, f.fCintura)).toBeCloseTo(dist(e.eAxila, e.eCintura), 3)
      expect(dist(f.fCintura, f.fPierna)).toBeCloseTo(dist(e.eCintura, e.ePierna), 3)
      expect(dist(f.fCentroAbajo, f.fEntrepierna)).toBeCloseTo(dist(e.eCentroAbajo, e.eEntrepierna), 3)
    }
  })

  it('sale de las medidas con holgura negativa (licra)', () => {
    const m = talla('dama-M')
    const { front } = partes({ xStretch: 0.2 })
    // Medio delantero en el busto = un cuarto del busto, reducido por la elasticidad.
    expect(front?.points.fAxila?.x).toBeCloseTo((m.chest ?? 0) / 4 / 1.2, 1)
    const chica = partes({}, talla('dama-XS')).front?.paths.seam?.length() ?? 0
    const grande = partes({}, talla('dama-3XL')).front?.paths.seam?.length() ?? 0
    expect(grande).toBeGreaterThan(chica)
  })

  it('cada opción cambia lo que debe', () => {
    const base = partes({})
    expect(partes({ escote: 'v' }).front?.points.fCentroArriba?.y).toBeGreaterThan(base.front?.points.fCentroArriba?.y ?? 0)
    expect(partes({ espalda: 'baja' }).back?.points.eCentroArriba?.y).toBeGreaterThan(partes({ espalda: 'alta' }).back?.points.eCentroArriba?.y ?? 0)
    expect(partes({ pierna: 'alta' }).front?.points.fPierna?.y).toBeLessThan(partes({ pierna: 'short' }).front?.points.fPierna?.y ?? 0)
    expect(partes({ strapLength: 1.2 }).strap?.paths.seam?.length()).toBeGreaterThan(base.strap?.paths.seam?.length() ?? 0)
    const corte = dibujar(D, SLUG, { measurements: talla('dama-M'), options: {}, sa: 10 }, dic).corte
    expect(corte.find((c) => c.pieza === 'Delantero')?.materiales.map((m) => m.material)).toEqual(['tela principal', 'forro'])
    expect(corte.find((c) => c.pieza === 'Tirante')?.materiales[0]).toMatchObject({ cantidad: 2, espejo: false })
  })

  it('todas las opciones visibles tienen título en español', () => {
    const ops = dibujar(D, SLUG, { measurements: talla('dama-M'), options: {}, sa: 10 }, dic).opciones
    for (const o of ops) {
      expect(es.o?.[o.nombre]?.t, o.nombre).toBeTruthy()
      for (const v of o.lista ?? []) expect(es.o?.[`${o.nombre}.${v}`]?.t, `${o.nombre}.${v}`).toBeTruthy()
    }
  })
})
