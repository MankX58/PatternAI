// Puente entre la geometría en números (creador.ts) y FreeSewing v4, que no trae tipos: lo mínimo que se usa.
import type { Pt, Tramo } from './creador.ts'

export interface P {
  x: number
  y: number
}
export interface Pa {
  move(p: P): Pa
  line(p: P): Pa
  curve(cp1: P, cp2: P, p: P): Pa
  close(): Pa
  join(otro: Pa): Pa
  offset(d: number): Pa
  clone(): Pa
  length(): number
  shiftAlong(d: number): P
  setClass(c: string): Pa
  addText(texto: string, clase?: string): Pa
  hide(): Pa
  unhide(): Pa
}
/** Las medidas que piden la falda y el vestido (FreeSewing no dibuja si falta alguna). */
export type Medida =
  | 'waist' | 'seat' | 'waistToSeat' | 'waistToKnee' | 'waistToFloor'
  | 'chest' | 'underbust' | 'neck' | 'shoulderToShoulder' | 'shoulderSlope' | 'hpsToWaistFront' | 'hpsToWaistBack'
  | 'hpsToBust' | 'bustSpan' | 'waistToArmpit' | 'waistToUnderbust' | 'biceps' | 'shoulderToWrist'

export interface Dibujo {
  Point: new (x: number, y: number) => P
  Path: new () => Pa
  Snippet: new (tipo: string, p: P) => unknown
  points: Record<string, P>
  paths: Record<string, Pa>
  snippets: Record<string, unknown>
  options: Record<string, number | string>
  measurements: Record<Medida, number>
  sa: number
  store: { cutlist: { setCut(c: object): void } }
  macro(nombre: string, config: object): void
  part: { hide(): unknown }
}

export const punto = (d: Dibujo, p: Pt): P => new d.Point(p.x, p.y)

/** Los tramos como un camino de FreeSewing. */
export function camino(d: Dibujo, tramos: Tramo[]): Pa {
  const q = (p: Pt) => punto(d, p)
  const pa = new d.Path().move(q(tramos[0]?.a ?? { x: 0, y: 0 }))
  for (const t of tramos) {
    if (t.c1 && t.c2) pa.curve(q(t.c1), q(t.c2), q(t.b))
    else pa.line(q(t.b))
  }
  return pa
}

/** Si el contorno (cerrado del último punto al primero) va en sentido horario en pantalla: área con signo > 0. */
export const horario = (ts: Tramo[]) =>
  ts.reduce((s, t) => s + t.a.x * t.b.y - t.b.x * t.a.y, 0) + ((ts.at(-1)?.b.x ?? 0) * (ts[0]?.a.y ?? 0) - (ts[0]?.a.x ?? 0) * (ts.at(-1)?.b.y ?? 0)) > 0

/**
 * Contorno de una media pieza: `borde` va del centro (arriba o abajo) al otro extremo del centro. Al doblez, el centro
 * es el doblez y no lleva margen; si no, la pieza se corta doble con costura en el centro.
 */
export function pieza(d: Dibujo, borde: Tramo[], o: { alDoblez: boolean; clase?: string }) {
  const { paths, macro } = d
  // El offset de FreeSewing va a la derecha del camino: en sentido horario (en pantalla, y hacia abajo) cae adentro.
  const sa = horario(borde) ? -d.sa : d.sa
  const clase = o.clase ?? 'fabric'
  const b = camino(d, borde).hide()
  const inicio = punto(d, borde[0]?.a ?? { x: 0, y: 0 })
  const fin = punto(d, borde.at(-1)?.b ?? { x: 0, y: 0 })
  paths.seam = b.clone().close().unhide().setClass(clase)
  if (sa) paths.sa = (o.alDoblez ? new d.Path().move(inicio).join(b.offset(sa)).line(fin) : paths.seam.offset(sa)).setClass(`${clase} sa`)
  if (o.alDoblez) macro('cutonfold', { from: inicio, to: fin, grainline: true })
}

/** Marca dentro de la pieza (pinzas, prenses, cremallera), sin margen ni relleno. */
export const marca = (d: Dibujo, pts: Pt[]) => {
  const pa = new d.Path().move(punto(d, pts[0] ?? { x: 0, y: 0 }))
  for (const p of pts.slice(1)) pa.line(punto(d, p))
  return pa.setClass('help')
}

export const piquete = (d: Dibujo, nombre: string, p: Pt) => {
  d.snippets[nombre] = new d.Snippet('notch', punto(d, p))
}
