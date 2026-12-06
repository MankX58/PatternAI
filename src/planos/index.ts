// Planos paramétricos por diseño: los presets con `parametrico: true` tienen aquí su plano, sus opciones y cómo se
// pasan a la ficha. El molde, la pestaña Ficha y plano, "Crear ficha" y el molde del proyecto usan solo este registro.
import type { Croquis } from '../../shared/schemas/ficha.ts'
import { croquisCreador, planoFalda, planoVestido, recorteCreador } from './creador.ts'
import { FALDA_POR_DEFECTO, OPCIONES_FALDA, OPCIONES_VESTIDO, VESTIDO_POR_DEFECTO } from './opciones-creador.ts'
import { OPCIONES, POR_DEFECTO, croquisDe, miniaturaOpcion, planoVestidoBano, type Callout } from './vestido-bano.ts'

export type { Callout }
export type Opciones = Record<string, string>

export interface Plano {
  /** Las opciones del plano se traducen con plano.<clave>.<opción>.titulo y plano.<clave>.<opción>.<valor>. */
  clave: string
  opciones: Readonly<Record<string, readonly string[]>>
  porDefecto: Opciones
  dibujar: (o: Opciones, cfg?: { marcas?: boolean }) => { svg: string; callouts: Callout[] }
  croquis: (c: Callout[]) => Croquis
  miniatura: (o: Opciones, k: string, v: string) => string
  /** Opciones que no aplican con las demás (con elástico la falda no lleva cierre). */
  ocultas?: (o: Opciones) => string[]
}

const comoDato = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

export const PLANOS: Record<string, Plano> = {
  'vestido-bano-enterizo': {
    clave: 'vestidoBano',
    opciones: OPCIONES,
    porDefecto: POR_DEFECTO,
    dibujar: (o, cfg) => planoVestidoBano(o, cfg),
    croquis: croquisDe,
    miniatura: (o, k, v) => miniaturaOpcion(o as never, k as never, v),
  },
  'falda-creador': {
    clave: 'falda',
    opciones: OPCIONES_FALDA,
    porDefecto: FALDA_POR_DEFECTO,
    dibujar: (o, cfg) => planoFalda(o, cfg),
    croquis: croquisCreador,
    miniatura: (o, k, v) => comoDato(recorteCreador(planoFalda({ ...o, [k]: v }, { marcas: false }).svg, k)),
    ocultas: (o) => (o.remate === 'elastico' ? ['cierre'] : []),
  },
  'vestido-creador': {
    clave: 'vestido',
    opciones: OPCIONES_VESTIDO,
    porDefecto: VESTIDO_POR_DEFECTO,
    dibujar: (o, cfg) => planoVestido(o, cfg),
    croquis: croquisCreador,
    miniatura: (o, k, v) => comoDato(recorteCreador(planoVestido({ ...o, [k]: v }, { marcas: false }).svg, k)),
  },
}

export const planoDe = (slug: string): Plano | undefined => PLANOS[slug]

/** Las opciones del plano que trae un juego de opciones del molde (las que no trae o no valen, por defecto). */
export function opcionesDe(pl: Plano, o: Record<string, unknown>): Opciones {
  const r = { ...pl.porDefecto }
  for (const [k, vs] of Object.entries(pl.opciones)) if (vs.includes(o[k] as string)) r[k] = o[k] as string
  return r
}

/** Las opciones que se ven, en orden. */
export const clavesDe = (pl: Plano, o: Opciones) => Object.keys(pl.opciones).filter((k) => !pl.ocultas?.(o).includes(k))

/** "Escote: Corazón", … para la descripción de la ficha. */
export const detallesDe = (pl: Plano, o: Opciones, t: (k: string) => string) =>
  clavesDe(pl, o).map((k) => `${t(`plano.${pl.clave}.${k}.titulo`)}: ${t(`plano.${pl.clave}.${k}.${o[k]}`)}`)
