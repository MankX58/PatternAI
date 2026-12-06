// La tizada desde la ficha (4a): qué tallas van en la marcada y cómo queda el consumo. Puro (se prueba en Node).
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import type { Ajustes } from '../molde/motor.ts'
import { TALLAS, tallaPorDefecto, type Talla } from '../molde/tallas.ts'
import type { Tizada } from '../molde/tizada.ts'

type T = (clave: string, opciones?: Record<string, unknown>) => string

/** Margen de costura de la tizada de una ficha (la ficha no guarda el del molde): 1 cm. */
export const MARGEN_FICHA = 10

const letra = (s: string) => s.trim().toUpperCase().replace(/^XXXL$/, '3XL').replace(/^2XL$/, 'XXL')

export interface TallasFicha {
  /** Una prenda de cada talla de la curva (marcada mixta): las cantidades del lote multiplican el consumo. */
  tallas: { nombre: string; ajustes: Ajustes; cantidad: number }[]
  /** Tallas de la curva que no son XS–3XL (no hay molde para ellas). */
  sinMolde: string[]
  /** Prendas del lote, si la curva trae cantidades. */
  lote?: number
}

/** `lista`: las tallas del molde; con la tabla de la marca (4c), `tallasDe(tabla)`. */
export function tallasDeFicha(doc: FichaDoc, publico: string, aMedida: string, lista: Talla[] = TALLAS): TallasFicha {
  const o = doc.origen
  const linea = o?.linea ?? (tallaPorDefecto(publico).startsWith('caballero') ? 'caballero' : 'dama')
  const de = (l: string) => lista.find((x) => x.grupo === linea && (x.letra === l.trim() || x.letra === letra(l)))
  const ajustes = (medidas: Record<string, number>): Ajustes => ({ measurements: medidas, options: o?.opciones ?? {}, sa: MARGEN_FICHA })
  const base = de(o?.talla ?? 'M') ?? de('M') ?? lista.find((x) => x.grupo === linea) ?? lista[0]
  if (!base) return { tallas: [], sinMolde: [] }
  const cantidades = doc.tallas.map((x) => x.cantidad).filter((n): n is number => typeof n === 'number')
  const lote = cantidades.length ? cantidades.reduce((a, b) => a + b, 0) : undefined
  // Un proyecto a medida (medidas de una clienta) es una sola prenda.
  if (o?.medidas && Object.keys(o.medidas).length) return { tallas: [{ nombre: aMedida, ajustes: ajustes({ ...base.medidas, ...o.medidas }), cantidad: 1 }], sinMolde: [] }
  const tallas: TallasFicha['tallas'] = []
  const sinMolde: string[] = []
  for (const x of doc.tallas) {
    if (!x.nombre.trim() || x.cantidad === 0) continue
    const tt = de(x.nombre)
    if (!tt) sinMolde.push(x.nombre)
    else if (!tallas.some((y) => y.nombre === tt.letra)) tallas.push({ nombre: tt.letra, ajustes: ajustes(tt.medidas), cantidad: 1 })
  }
  if (!tallas.length) tallas.push({ nombre: base.letra, ajustes: ajustes(base.medidas), cantidad: 1 })
  return { tallas, sinMolde, ...(lote && { lote }) }
}

/**
 * Pone el consumo de la tizada en la fila de esa tela (por nombre; si no, la primera que no es forro) o en una fila nueva.
 * Devuelve la lista de consumo nueva.
 */
export function consumoConTizada(consumo: NonNullable<FichaDoc['consumo']>, tz: Tizada, metros: number, anchoCm: number, t: T): NonNullable<FichaDoc['consumo']> {
  const nombre = tz.material.charAt(0).toUpperCase() + tz.material.slice(1)
  const tallas = [...new Set(tz.piezas.map((p) => p.talla))].join(', ')
  const nota = t('tizada.nota', { pct: Math.round(tz.aprovechamiento * 100), tendido: t(tz.doblada ? 'tizada.tendidoDoblada' : 'tizada.tendidoAbierta'), ancho: anchoCm, tallas }).slice(0, 160)
  const fila = { anchoCm: Math.min(300, Math.max(50, Math.round(anchoCm))), metros: Math.min(10, Math.max(0.05, metros)), nota }
  const esForro = (s: string) => /forro/i.test(s)
  let i = consumo.findIndex((c) => c.material.toLowerCase() === tz.material.toLowerCase())
  if (i < 0 && !esForro(tz.material)) i = consumo.findIndex((c) => !esForro(c.material))
  if (i < 0 && esForro(tz.material)) i = consumo.findIndex((c) => esForro(c.material))
  if (i < 0) return [...consumo, { material: nombre.slice(0, 60), ...fila }].slice(0, 10)
  return consumo.map((c, j) => (j === i ? { ...c, ...fila } : c))
}
