// Plan de impresión del molde a escala real, por piezas: las que caben en una hoja salen enteras
// (varias por hoja si caben); las más grandes se reparten en hojas A1, A2… que se unen con marcas.
// El PDF lo arma pdfMolde.ts; este archivo es puro (se prueba en Node).
import type { Pieza } from './motor.ts'

export const PAPELES = {
  carta: { ancho: 215.9, alto: 279.4 },
  a4: { ancho: 210, alto: 297 },
} as const
export type Papel = keyof typeof PAPELES | 'plotter'

/** Margen de cada hoja en mm: la mayoría de impresoras no imprime en el borde. */
export const MARGEN = 10
export const CUADRO_PRUEBA = 50 // mm

export interface Hoja {
  etiqueta: string
  fila: number
  col: number
  /** Esquina del trozo dentro del molde, en mm. */
  x: number
  y: number
}

export interface Mosaico {
  horizontal: boolean
  /** Tamaño de la hoja y del área útil (sin margen), en mm. */
  hoja: { ancho: number; alto: number }
  util: { ancho: number; alto: number }
  filas: number
  columnas: number
  hojas: Hoja[]
}

const letra = (n: number) => (n < 26 ? '' : String.fromCharCode(64 + Math.floor(n / 26))) + String.fromCharCode(65 + (n % 26))
export const etiqueta = (fila: number, col: number) => `${letra(fila)}${col + 1}`

/** Reparte el molde en hojas; usa la orientación que gaste menos papel (en empate, vertical). */
export function mosaico(ancho: number, alto: number, papel: keyof typeof PAPELES): Mosaico {
  const p = PAPELES[papel]
  const opciones = [false, true].map((horizontal) => {
    const hoja = horizontal ? { ancho: p.alto, alto: p.ancho } : { ancho: p.ancho, alto: p.alto }
    const util = { ancho: hoja.ancho - 2 * MARGEN, alto: hoja.alto - 2 * MARGEN }
    const columnas = Math.max(1, Math.ceil(ancho / util.ancho - 1e-9))
    const filas = Math.max(1, Math.ceil(alto / util.alto - 1e-9))
    const hojas: Hoja[] = []
    for (let f = 0; f < filas; f++)
      for (let c = 0; c < columnas; c++) hojas.push({ etiqueta: etiqueta(f, c), fila: f, col: c, x: c * util.ancho, y: f * util.alto })
    return { horizontal, hoja, util, filas, columnas, hojas }
  })
  const [v, h] = opciones as [Mosaico, Mosaico]
  return h.hojas.length < v.hojas.length ? h : v
}

/** Holgura alrededor de cada pieza y entre piezas, en mm. */
export const HOLGURA = 3
/** Franja superior de la hoja de plotter (título y cuadro de prueba), en mm. */
export const CABECERA_PLOTTER = 70

export interface Caja {
  x: number
  y: number
  ancho: number
  alto: number
}

/** Un trozo del molde puesto en la hoja: `recorte` en mm del molde, `x`/`y` en mm de la hoja. */
export interface Colocada {
  /** Sin pieza = el molde entero (plotter). */
  pieza?: Pieza
  recorte: Caja
  x: number
  y: number
}

export interface Tramo {
  pieza: Pieza
  etiqueta: string
  fila: number
  col: number
  filas: number
  columnas: number
}

export interface Pagina {
  ancho: number
  alto: number
  colocadas: Colocada[]
  /** Hoja de una pieza grande repartida en varias. */
  tramo?: Tramo
}

const conHolgura = (p: Pieza): Caja => ({ x: p.x - HOLGURA, y: p.y - HOLGURA, ancho: p.ancho + 2 * HOLGURA, alto: p.alto + 2 * HOLGURA })

/** Páginas del molde (sin la portada). */
export function planificar(piezas: Pieza[], ancho: number, alto: number, papel: Papel): Pagina[] {
  if (papel === 'plotter')
    return [{
      ancho: ancho + 2 * MARGEN,
      alto: alto + 2 * MARGEN + CABECERA_PLOTTER,
      colocadas: [{ recorte: { x: 0, y: 0, ancho, alto }, x: MARGEN, y: MARGEN + CABECERA_PLOTTER }],
    }]
  const p = PAPELES[papel]
  const vertical = { ancho: p.ancho - 2 * MARGEN, alto: p.alto - 2 * MARGEN }
  const paginas: Pagina[] = []
  // Estantes: las piezas que caben se ponen en fila, en su orden; si no cabe en la fila, abajo; si no, hoja nueva.
  let actual: Pagina | undefined
  let fx = 0
  let fy = 0
  let altoFila = 0
  for (const pieza of piezas) {
    const r = conHolgura(pieza)
    if (r.ancho <= vertical.ancho && r.alto <= vertical.alto) {
      if (actual && fx + r.ancho > vertical.ancho) [fx, fy, altoFila] = [0, fy + altoFila, 0]
      if (!actual || fy + r.alto > vertical.alto) {
        actual = { ancho: p.ancho, alto: p.alto, colocadas: [] }
        paginas.push(actual)
        ;[fx, fy, altoFila] = [0, 0, 0]
      }
      actual.colocadas.push({ pieza, recorte: r, x: MARGEN + fx, y: MARGEN + fy })
      fx += r.ancho
      altoFila = Math.max(altoFila, r.alto)
      continue
    }
    if (r.ancho <= vertical.alto && r.alto <= vertical.ancho) {
      paginas.push({ ancho: p.alto, alto: p.ancho, colocadas: [{ pieza, recorte: r, x: MARGEN, y: MARGEN }] })
      continue
    }
    const m = mosaico(r.ancho, r.alto, papel)
    for (const h of m.hojas)
      paginas.push({
        ...m.hoja,
        colocadas: [{
          pieza,
          recorte: { x: r.x + h.x, y: r.y + h.y, ancho: Math.min(m.util.ancho, r.ancho - h.x), alto: Math.min(m.util.alto, r.alto - h.y) },
          x: MARGEN,
          y: MARGEN,
        }],
        tramo: { pieza, etiqueta: h.etiqueta, fila: h.fila, col: h.col, filas: m.filas, columnas: m.columnas },
      })
  }
  return paginas
}
