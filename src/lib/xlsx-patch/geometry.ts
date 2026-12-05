// Direcciones de celda y geometría de hoja (anchos de columna y altos de fila en EMU).
import { child, children, root, type XDoc } from './pkg.ts'

export const EMU_PER_PX = 9525
export const EMU_PER_PT = 12700
/** Ancho máximo de dígito de Calibri 11 a 96 ppp (la fuente por defecto de Excel). */
const MAX_DIGIT_WIDTH_PX = 7

export function colToIndex(col: string): number {
  let n = 0
  for (const ch of col.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

export function indexToCol(i: number): string {
  let s = ''
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}

export interface CellAddr {
  col: number // 0-based
  row: number // 0-based
}

export function parseRef(ref: string): CellAddr {
  const m = /^([A-Z]+)(\d+)$/i.exec(ref)
  if (!m?.[1] || !m[2]) throw new Error(`Referencia inválida: ${ref}`)
  return { col: colToIndex(m[1]), row: Number(m[2]) - 1 }
}

export function toRef(a: CellAddr): string {
  return `${indexToCol(a.col)}${a.row + 1}`
}

export interface Range {
  from: CellAddr
  to: CellAddr // inclusivo
}

export function parseRange(range: string): Range {
  const [a, b] = range.split(':')
  const from = parseRef(a ?? '')
  return { from, to: b ? parseRef(b) : from }
}

/** Fórmula de ECMA-376 §18.3.1.13: caracteres → píxeles. */
function charWidthToPx(chars: number): number {
  return Math.trunc(((256 * chars + Math.trunc(128 / MAX_DIGIT_WIDTH_PX)) / 256) * MAX_DIGIT_WIDTH_PX)
}

export class SheetGeometry {
  private colPx = new Map<number, number>()
  private rowPt = new Map<number, number>()
  private defaultColPx: number
  private defaultRowPt: number

  constructor(sheet: XDoc) {
    const ws = root(sheet)
    const fmt = child(ws, 'sheetFormatPr')
    const defaultColWidth = Number(fmt?.getAttribute('defaultColWidth') ?? NaN)
    const base = Number(fmt?.getAttribute('baseColWidth') ?? 8)
    const chars = Number.isFinite(defaultColWidth)
      ? defaultColWidth
      : Math.trunc(((base * MAX_DIGIT_WIDTH_PX + 5) / MAX_DIGIT_WIDTH_PX) * 256) / 256
    this.defaultColPx = charWidthToPx(chars)
    this.defaultRowPt = Number(fmt?.getAttribute('defaultRowHeight') ?? 15)

    const cols = child(ws, 'cols')
    for (const c of cols ? children(cols, 'col') : []) {
      const min = Number(c.getAttribute('min')) - 1
      const max = Number(c.getAttribute('max')) - 1
      const hidden = c.getAttribute('hidden') === '1'
      const px = hidden ? 0 : charWidthToPx(Number(c.getAttribute('width') ?? chars))
      for (let i = min; i <= max; i++) this.colPx.set(i, px)
    }
    const data = child(ws, 'sheetData')
    for (const r of data ? children(data, 'row') : []) {
      const i = Number(r.getAttribute('r')) - 1
      if (r.getAttribute('hidden') === '1') this.rowPt.set(i, 0)
      else if (r.getAttribute('ht')) this.rowPt.set(i, Number(r.getAttribute('ht')))
    }
  }

  colEmu(i: number): number {
    return (this.colPx.get(i) ?? this.defaultColPx) * EMU_PER_PX
  }

  rowEmu(i: number): number {
    return (this.rowPt.get(i) ?? this.defaultRowPt) * EMU_PER_PT
  }

  colPxOf(i: number): number {
    return this.colPx.get(i) ?? this.defaultColPx
  }

  rowPtOf(i: number): number {
    return this.rowPt.get(i) ?? this.defaultRowPt
  }

  rangeSizeEmu(r: Range): { cx: number; cy: number } {
    let cx = 0
    let cy = 0
    for (let c = r.from.col; c <= r.to.col; c++) cx += this.colEmu(c)
    for (let w = r.from.row; w <= r.to.row; w++) cy += this.rowEmu(w)
    return { cx, cy }
  }

  /** Convierte un desplazamiento en EMU desde una celda en (celda, offset dentro de la celda). */
  locate(start: CellAddr, dx: number, dy: number): { col: number; colOff: number; row: number; rowOff: number } {
    let col = start.col
    let x = Math.round(dx)
    while (x >= this.colEmu(col) && this.colEmu(col) > 0) x -= this.colEmu(col++)
    let row = start.row
    let y = Math.round(dy)
    while (y >= this.rowEmu(row) && this.rowEmu(row) > 0) y -= this.rowEmu(row++)
    return { col, colOff: x, row, rowOff: y }
  }
}
