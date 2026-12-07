// Operaciones de la ficha con su puntada, largo y minutos: lo que falta se estima con las plantillas (puro, probado en
// tests/ficha/operaciones.test.ts). Las fichas de antes de la 3f traen las operaciones sin esos datos.
// - completarOperaciones: lo que se puede saber (la operación con el mismo nombre en la plantilla de la prenda, o en
//   otra, y la puntada de la máquina). Corre solo, también en fichas viejas.
// - con `tipicos`: para las operaciones que no están en ninguna plantilla, lo típico de esa máquina en esta prenda.
// El largo de la plantilla es de la talla M: se lleva a la talla del molde con `escalaTalla`.
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import { PUNTADAS_MAQUINA, type Plantilla } from '../../shared/schemas/plantilla.ts'
import { TALLAS } from '../molde/tallas.ts'

type Operacion = NonNullable<FichaDoc['operaciones']>[number]

const normal = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const cose = (o: Operacion) => Boolean(PUNTADAS_MAQUINA[o.maquina])
const mediana = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length === 0 ? undefined : s.length % 2 ? s[m] : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2
}

/**
 * Cuánto más grande es la prenda que la talla M de su línea, por busto o pecho, cintura y cadera (las medidas del molde:
 * las de la talla y encima las propias). 1 si no hay con qué comparar.
 */
// ponytail: un solo factor para todas las costuras (los contornos crecen más que los largos entre tallas); por zona si el hilo o el resorte lo piden.
export function escalaTalla(origen: FichaDoc['origen']): number {
  if (!origen) return 1
  const linea = origen.linea ?? 'dama'
  const base = TALLAS.find((x) => x.id === `${linea}-M`)?.medidas ?? {}
  const medidas = { ...TALLAS.find((x) => x.id === `${linea}-${origen.talla}`)?.medidas, ...origen.medidas }
  let [a, b] = [0, 0]
  for (const k of ['chest', 'waist', 'seat']) {
    if (!medidas[k] || !base[k]) continue
    a += medidas[k]
    b += base[k]
  }
  return b ? Math.min(1.8, Math.max(0.6, a / b)) : 1
}

export interface Contexto {
  /** Todas las plantillas (catalog/plantillas). */
  plantillas: Plantilla[]
  /** La plantilla de esta prenda, si se sabe. */
  propia?: Plantilla
  /** `escalaTalla` de la ficha. */
  escala?: number
  /** También lo típico de la máquina para las operaciones que no están en ninguna plantilla (botón "Estimar"). */
  tipicos?: boolean
}

/** La misma operación en la plantilla de la prenda o, si no, en otra (mejor con la misma máquina). */
function referencia(o: Operacion, c: Contexto) {
  const n = normal(o.operacion)
  if (!n) return undefined
  const en = (p?: Plantilla) => p?.operaciones.filter((x) => normal(x.operacion) === n) ?? []
  const todas = c.plantillas.flatMap(en)
  return [...en(c.propia), ...todas].find((x) => x.maquina === o.maquina) ?? en(c.propia)[0] ?? todas[0]
}

/** Lo típico de la máquina: la mediana de sus operaciones en la plantilla de la prenda o, si no tiene, en todas. */
function tipico(o: Operacion, c: Contexto, campo: 'largoCm' | 'minutos') {
  const de = (ps: Plantilla[]) => mediana(ps.flatMap((p) => p.operaciones).filter((x) => x.maquina === o.maquina).flatMap((x) => (x[campo] === undefined ? [] : [x[campo]])))
  return de(c.propia ? [c.propia] : []) ?? de(c.plantillas)
}

/** Las operaciones con lo que faltaba estimado; la misma lista si no había nada que poner. Nunca cambia lo escrito. */
export function completarOperaciones(ops: Operacion[], c: Contexto): Operacion[]
export function completarOperaciones(ops: Operacion[] | undefined, c: Contexto): Operacion[] | undefined
export function completarOperaciones(ops: Operacion[] | undefined, c: Contexto): Operacion[] | undefined {
  if (!ops) return ops
  const k = c.escala ?? 1
  let cambio = false
  const out = ops.map((o) => {
    const validas = PUNTADAS_MAQUINA[o.maquina]
    const ref = referencia(o, c)
    const x = { ...o }
    if (validas && !x.puntada) x.puntada = ref?.puntada && validas.includes(ref.puntada) ? ref.puntada : validas[0]
    if (cose(x) && x.largoCm === undefined) {
      const largo = ref?.largoCm ?? (c.tipicos && o.operacion.trim() ? tipico(o, c, 'largoCm') : undefined)
      if (largo !== undefined) x.largoCm = Math.min(3000, Math.max(1, Math.round(largo * k)))
    }
    if (x.minutos === undefined) {
      const min = ref?.minutos ?? (c.tipicos && o.operacion.trim() ? tipico(o, c, 'minutos') : undefined)
      if (min !== undefined) x.minutos = Math.round(min * 100) / 100
    }
    if (x.puntada === o.puntada && x.largoCm === o.largoCm && x.minutos === o.minutos) return o
    cambio = true
    return x
  })
  return cambio ? out : ops
}

/** Largos de la plantilla (talla M) llevados a la talla del molde. */
export const escalarLargos = (ops: Operacion[], k: number): Operacion[] =>
  k === 1 ? ops : ops.map((o) => (o.largoCm === undefined ? o : { ...o, largoCm: Math.min(3000, Math.max(1, Math.round(o.largoCm * k))) }))

/** Operaciones con nombre a las que aún les falta el largo o los minutos (lo que el botón "Estimar" puede llenar). */
export const faltan = (ops: Operacion[] = []) => ops.filter((o) => o.operacion.trim() && (o.minutos === undefined || (cose(o) && o.largoCm === undefined))).length
