// Plano paramétrico propio (MIT): vestido de baño enterizo clásico, frente y espalda.
// FreeSewing no tiene este diseño y sus dibujos son fijos; aquí las opciones cambian la silueta
// y las especificaciones salen numeradas sobre el plano (callouts, PLAN.md §1.3 y §7.2).
// Se dibuja la mitad derecha de cada vista y se refleja con <use>: la prenda es simétrica.
import type { Croquis } from '../../shared/schemas/ficha.ts'

export const OPCIONES = {
  escote: ['redondo', 'corazon', 'v', 'recto'],
  tirante: ['delgado', 'ancho', 'halter'],
  espalda: ['alta', 'u', 'baja'],
  pierna: ['clasica', 'alta', 'short'],
} as const

export type OpcionesVestidoBano = { [K in keyof typeof OPCIONES]: (typeof OPCIONES)[K][number] }

export const POR_DEFECTO: OpcionesVestidoBano = { escote: 'redondo', tirante: 'delgado', espalda: 'u', pierna: 'clasica' }

export interface Callout {
  n: number
  vista: 'frente' | 'espalda'
  x: number
  y: number
  titulo: string
  descripcion: string
}

const ELASTICO = 'Elástico de baño doblado hacia adentro, con pespunte en zigzag.'

const TEXTOS = {
  escote: { redondo: 'Escote redondo', corazon: 'Escote corazón', v: 'Escote en V', recto: 'Escote recto' },
  tirante: { delgado: 'Tirantes delgados', ancho: 'Tirantes anchos', halter: 'Cuello halter' },
  espalda: { alta: 'Espalda alta', u: 'Espalda en U', baja: 'Espalda baja' },
  pierna: { clasica: 'Pierna clásica', alta: 'Pierna alta', short: 'Pierna tipo short' },
} as const

const F = 100 // centro del frente
const E = 300 // centro de la espalda
const ANCHO = 400
const ALTO = 285
/** Dónde va el número: los puntos del centro a la izquierda, los del costado a la derecha. */
const numeroX = (c: Callout) => {
  const cx = c.vista === 'frente' ? F : E
  return c.x === cx ? cx - 72 : cx + 72
}
const SISA = 96 // y de la axila
const BASE_TIRANTE = 52 // y donde arranca el tirante en la espalda

/** Mitad derecha del frente o la espalda: escote → tirante → sisa → costado → pierna → entrepierna. */
function mitad(cx: number, o: OpcionesVestidoBano, vista: 'frente' | 'espalda') {
  const p = (dx: number, y: number) => `${cx + dx},${y}`
  // Escote: punto central y curva hasta la base del tirante.
  let centro: number
  let base: number
  let escote: string
  if (vista === 'frente') {
    ;[centro, base, escote] = {
      redondo: [78, 52, `C ${p(12, 78)} ${p(19, 66)} ${p(20, 52)}`],
      corazon: [84, 62, `C ${p(4, 66)} ${p(16, 58)} ${p(20, 62)}`],
      v: [110, 52, `L ${p(20, 52)}`],
      recto: [60, 60, `L ${p(20, 60)}`],
    }[o.escote] as [number, number, string]
  } else {
    base = BASE_TIRANTE
    ;[centro, escote] = {
      alta: [50, `C ${p(10, 50)} ${p(18, 51)} ${p(20, 52)}`],
      u: [122, `C ${p(19, 122)} ${p(20, 92)} ${p(20, 52)}`],
      baja: [165, `C ${p(23, 165)} ${p(22, 100)} ${p(20, 52)}`],
    }[o.espalda] as [number, string]
  }
  const w = o.tirante === 'ancho' ? 12 : 5
  let tirante: string
  if (o.tirante === 'halter' && vista === 'espalda') tirante = '' // en la espalda el halter no pasa por el hombro
  else if (o.tirante === 'halter') tirante = `L ${p(4, 10)} L ${p(4 + w + 3, 8)} L ${p(20 + w, base + 2)}`
  else tirante = `L ${p(26, 14)} L ${p(26 + w, 14)} L ${p(20 + w, base + 2)}`
  const sisa =
    o.tirante === 'halter' && vista === 'espalda'
      ? `C ${p(30, base + 10)} ${p(40, 90)} ${p(48, SISA)}`
      : `C ${p(22 + w, base + 22)} ${p(40, 92)} ${p(48, SISA)}`
  const cintura = `C ${p(46, 125)} ${p(38, 140)} ${p(39, 160)}`
  const entrepierna = o.pierna === 'short' ? 258 : 270
  const pierna = {
    clasica: `C ${p(40, 180)} ${p(50, 190)} ${p(50, 205)} L ${p(50, 218)} C ${p(38, 232)} ${p(16, 248)} ${p(11, 270)}`,
    alta: `C ${p(40, 175)} ${p(46, 183)} ${p(48, 188)} C ${p(34, 212)} ${p(14, 240)} ${p(11, 270)}`,
    short: `C ${p(40, 180)} ${p(50, 190)} ${p(50, 205)} L ${p(51, 248)} L ${p(11, 258)}`,
  }[o.pierna]
  const d = `M ${p(0, centro)} ${escote} ${tirante} ${sisa} ${cintura} ${pierna} L ${p(0, entrepierna)}`
  // Puntos de referencia para los callouts.
  const puntos = {
    escote: { x: cx, y: centro },
    tirante: o.tirante === 'halter' ? { x: cx + 12 + w / 2, y: (base + 10) / 2 } : { x: cx + 23 + w / 2, y: (base + 14) / 2 },
    sisa: { x: cx + 40, y: 88 },
    costado: { x: cx + 39, y: 160 },
    pierna: o.pierna === 'short' ? { x: cx + 30, y: 253 } : o.pierna === 'alta' ? { x: cx + 32, y: 215 } : { x: cx + 33, y: 238 },
    forro: { x: cx, y: entrepierna - 16 },
  }
  return { d, entrepierna, puntos }
}

/** `marcas: false` dibuja la prenda sola, sin los números (miniaturas y dibujo base del compositor del plano, 3c). */
export function planoVestidoBano(opciones: Partial<OpcionesVestidoBano> = {}, { marcas = true } = {}): { svg: string; callouts: Callout[] } {
  const o = { ...POR_DEFECTO, ...opciones }
  const fr = mitad(F, o, 'frente')
  const es = mitad(E, o, 'espalda')
  const ELASTICO_PIERNA = o.pierna === 'short' ? 'Ruedo con doblez y pespunte de recubridora.' : ELASTICO
  const specs: Omit<Callout, 'n'>[] = [
    { vista: 'frente', ...fr.puntos.escote, titulo: TEXTOS.escote[o.escote], descripcion: ELASTICO },
    {
      vista: 'frente',
      ...fr.puntos.tirante,
      titulo: TEXTOS.tirante[o.tirante],
      descripcion: o.tirante === 'halter' ? 'Tirante continuo que se amarra en la nuca.' : 'Tela doblada con elástico por dentro.',
    },
    { vista: 'frente', ...fr.puntos.sisa, titulo: 'Sisa', descripcion: ELASTICO },
    { vista: 'frente', ...fr.puntos.costado, titulo: 'Costura lateral', descripcion: 'Unida con fileteadora de 4 hilos.' },
    { vista: 'frente', ...fr.puntos.pierna, titulo: TEXTOS.pierna[o.pierna], descripcion: ELASTICO_PIERNA },
    { vista: 'frente', ...fr.puntos.forro, titulo: 'Forro de entrepierna', descripcion: 'Forro cosido en el contorno de la entrepierna.' },
    { vista: 'espalda', ...es.puntos.escote, titulo: TEXTOS.espalda[o.espalda], descripcion: ELASTICO },
  ]
  if (o.tirante === 'halter') specs.push({ vista: 'espalda', x: E, y: 12, titulo: 'Amarre en la nuca', descripcion: 'Los tirantes se anudan detrás del cuello.' })
  const callouts = specs.map((c, i) => ({ n: i + 1, ...c }))

  // Marcador: punto en la prenda y número afuera (los del centro a la izquierda, los del costado a la derecha).
  const marcador = (c: Callout) => {
    const lx = numeroX(c)
    return (
      `<circle cx="${c.x}" cy="${c.y}" r="1.8" fill="currentColor" stroke="none"/>` +
      `<line x1="${c.x}" y1="${c.y}" x2="${lx}" y2="${c.y}" stroke-width="0.6"/>` +
      `<circle cx="${lx}" cy="${c.y}" r="8" fill="#fff" stroke-width="1"/>` +
      `<text x="${lx}" y="${c.y + 3.2}" text-anchor="middle" font-size="9" font-family="sans-serif" fill="currentColor" stroke="none">${c.n}</text>`
    )
  }
  const forro = (cx: number, y: number) => `<path d="M ${cx - 14},${y - 20} Q ${cx},${y - 10} ${cx + 14},${y - 20}" stroke-dasharray="2.4,1.6" stroke-width="0.8" opacity="0.6"/>`
  const lazo = o.tirante === 'halter' ? `<path d="M ${E - 20},16 Q ${E - 8},8 ${E},12 Q ${E + 8},8 ${E + 20},16"/><circle cx="${E}" cy="12" r="2.5"/>` : ''
  const vista = (id: string, d: string, cx: number) => `<path id="${id}" d="${d}"/><use href="#${id}" transform="translate(${2 * cx} 0) scale(-1 1)"/>`
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${ALTO}" color="#1e1b18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
    vista('vb-frente', fr.d, F) +
    vista('vb-espalda', es.d, E) +
    forro(F, fr.entrepierna) +
    lazo +
    (marcas ? callouts.map(marcador).join('') : '') +
    `<text x="${F}" y="282" text-anchor="middle" font-size="9" font-family="sans-serif" fill="currentColor" stroke="none">Frente</text>` +
    `<text x="${E}" y="282" text-anchor="middle" font-size="9" font-family="sans-serif" fill="currentColor" stroke="none">Espalda</text>` +
    `</svg>\n`
  return { svg, callouts }
}

/** Las opciones del plano que trae un juego de opciones del molde (el resto, por defecto). */
export function opcionesPlano(o: Record<string, unknown>): OpcionesVestidoBano {
  const r = { ...POR_DEFECTO }
  for (const k of Object.keys(OPCIONES) as (keyof OpcionesVestidoBano)[]) {
    const v = o[k]
    if ((OPCIONES[k] as readonly unknown[]).includes(v)) (r as Record<string, unknown>)[k] = v
  }
  return r
}

/** "Escote: Corazón", … para la descripción de la ficha. `t` traduce con las claves plano.vestidoBano.*. */
export const detallesPlano = (o: OpcionesVestidoBano, t: (k: string) => string) =>
  (Object.keys(OPCIONES) as (keyof OpcionesVestidoBano)[]).map((k) => `${t(`plano.vestidoBano.${k}.titulo`)}: ${t(`plano.vestidoBano.${k}.${o[k]}`)}`)

/** Los números del plano en el croquis de la ficha (3c): de 0 a 1 sobre el dibujo, donde los pone `planoVestidoBano`. */
export const croquisDe = (callouts: Callout[]): Croquis => ({
  callouts: callouts.map((c) => ({ n: c.n, x: c.x / ANCHO, y: c.y / ALTO, lx: numeroX(c) / ANCHO, ly: c.y / ALTO })),
  lupas: [],
})

/** Miniatura de una opción: el plano sin números con ese valor, recortado a la vista que cambia (la espalda o el frente). */
export function miniaturaOpcion(base: OpcionesVestidoBano, k: keyof OpcionesVestidoBano, v: string): string {
  const svg = planoVestidoBano({ ...base, [k]: v }, { marcas: false }).svg.replace(`viewBox="0 0 ${ANCHO} ${ALTO}"`, `viewBox="${k === 'espalda' ? 205 : 5} 10 190 270"`)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
