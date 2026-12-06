// Escritura de celdas: conserva el estilo (s=), nunca pisa fórmulas y nunca edita un <si> compartido.
import { NS, Pkg, child, children, descendants, root, type XDoc, type XEl } from './pkg.ts'
import { SheetGeometry, indexToCol, parseRange, parseRef, type Range } from './geometry.ts'

export type CellValue = string | number | null

export class SharedStrings {
  private readonly pkg: Pkg
  private readonly doc: XDoc
  private readonly path: string
  private constructor(pkg: Pkg, doc: XDoc, path: string) {
    this.pkg = pkg
    this.doc = doc
    this.path = path
  }

  static async open(pkg: Pkg): Promise<SharedStrings> {
    const path = 'xl/sharedStrings.xml'
    if (!pkg.has(path)) throw new Error('La plantilla no tiene sharedStrings.xml (caso no soportado aún)')
    return new SharedStrings(pkg, await pkg.xml(path), path)
  }

  text(index: number): string {
    const si = children(root(this.doc), 'si')[index]
    return si ? descendants(si, 't').map((t) => t.textContent ?? '').join('') : ''
  }

  /** Añade un <si> nuevo y devuelve su índice. */
  append(text: string): number {
    const sst = root(this.doc)
    const si = this.doc.createElementNS(NS.main, 'si')
    const t = this.doc.createElementNS(NS.main, 't')
    if (/^\s|\s$|\n/.test(text)) t.setAttribute('xml:space', 'preserve')
    t.appendChild(this.doc.createTextNode(text))
    si.appendChild(t)
    sst.appendChild(si)
    const unique = children(sst, 'si').length
    sst.setAttribute('uniqueCount', String(unique))
    this.pkg.touch(this.path)
    return unique - 1
  }

  /**
   * Vacía los <si> que ninguna celda usa: tras reemplazar un valor, el texto viejo (p. ej. el nombre
   * de quien llenó la plantilla) quedaría huérfano dentro del archivo. Los índices no cambian y un
   * <si> sin referencias no es compartido, así que vaciarlo no afecta a ninguna celda.
   */
  blankUnused(sheets: XDoc[]): void {
    const used = new Set<number>()
    for (const doc of sheets) {
      for (const c of descendants(doc, 'c')) {
        if (c.getAttribute('t') !== 's') continue
        const v = child(c, 'v')
        if (v) used.add(Number(v.textContent))
      }
    }
    children(root(this.doc), 'si').forEach((si, i) => {
      if (used.has(i) || this.text(i) === '') return
      while (si.firstChild) si.removeChild(si.firstChild)
      si.appendChild(this.doc.createElementNS(NS.main, 't'))
    })
    this.pkg.touch(this.path)
  }

  /** count = número de celdas t="s" del libro; se recalcula al final. */
  setCount(n: number): void {
    root(this.doc).setAttribute('count', String(n))
    this.pkg.touch(this.path)
  }
}

function findOrCreateRow(doc: XDoc, sheetData: XEl, rowIndex: number): XEl {
  const r = rowIndex + 1
  let before: XEl | null = null
  for (const row of children(sheetData, 'row')) {
    const n = Number(row.getAttribute('r'))
    if (n === r) return row
    if (n > r) {
      before = row
      break
    }
  }
  const row = doc.createElementNS(NS.main, 'row')
  row.setAttribute('r', String(r))
  sheetData.insertBefore(row, before)
  return row
}

function findOrCreateCell(doc: XDoc, row: XEl, ref: string): XEl {
  const col = parseRef(ref).col
  let before: XEl | null = null
  for (const c of children(row, 'c')) {
    const cref = c.getAttribute('r') ?? ''
    if (cref === ref) return c
    if (parseRef(cref).col > col) {
      before = c
      break
    }
  }
  const c = doc.createElementNS(NS.main, 'c')
  c.setAttribute('r', ref)
  // Celda nueva: hereda el estilo de la fila si lo tiene.
  if (row.getAttribute('customFormat') === '1' && row.getAttribute('s')) c.setAttribute('s', row.getAttribute('s') ?? '0')
  row.insertBefore(c, before)
  return c
}

export interface CellWriteResult {
  skipped?: string
}

export function writeCell(doc: XDoc, sst: SharedStrings, ref: string, value: CellValue): CellWriteResult {
  const ws = root(doc)
  const sheetData = child(ws, 'sheetData')
  if (!sheetData) throw new Error('Hoja sin sheetData')
  const row = findOrCreateRow(doc, sheetData, parseRef(ref).row)
  const c = findOrCreateCell(doc, row, ref)
  if (child(c, 'f')) return { skipped: `${ref} tiene una fórmula; no se sobrescribe` }

  for (const n of children(c)) c.removeChild(n)
  c.removeAttribute('t')
  if (value === null || value === '') return {}
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`${ref}: número inválido`)
    const v = doc.createElementNS(NS.main, 'v')
    v.appendChild(doc.createTextNode(String(value)))
    c.appendChild(v)
  } else {
    c.setAttribute('t', 's')
    const v = doc.createElementNS(NS.main, 'v')
    v.appendChild(doc.createTextNode(String(sst.append(value))))
    c.appendChild(v)
  }
  return {}
}

export function readCellText(doc: XDoc, sst: SharedStrings, ref: string): string {
  const c = descendants(doc, 'c').find((x) => x.getAttribute('r') === ref)
  if (!c) return ''
  const v = child(c, 'v')?.textContent ?? ''
  if (c.getAttribute('t') === 's') return sst.text(Number(v))
  if (c.getAttribute('t') === 'inlineStr') return descendants(c, 't').map((t) => t.textContent ?? '').join('')
  return v
}

export function countSharedStringCells(docs: XDoc[]): number {
  return docs.reduce((n, d) => n + descendants(d, 'c').filter((c) => c.getAttribute('t') === 's').length, 0)
}

export function mergedRangeAt(doc: XDoc, ref: string): Range {
  const a = parseRef(ref)
  for (const m of descendants(doc, 'mergeCell')) {
    const r = parseRange(m.getAttribute('ref') ?? '')
    if (a.col >= r.from.col && a.col <= r.to.col && a.row >= r.from.row && a.row <= r.to.row) return r
  }
  return { from: a, to: a }
}

/** Tamaño de fuente (pt) del estilo s de una celda, leído de styles.xml. */
/** Tamaño de fuente (pt) y ajuste de texto del estilo de la celda. */
export async function cellStyleOf(pkg: Pkg, doc: XDoc, ref: string): Promise<{ fontPt: number; wrap: boolean }> {
  const c = descendants(doc, 'c').find((x) => x.getAttribute('r') === ref)
  const s = Number(c?.getAttribute('s') ?? 0)
  const styles = await pkg.xml('xl/styles.xml')
  const xf = children(child(root(styles), 'cellXfs') ?? root(styles), 'xf')[s]
  const font = children(child(root(styles), 'fonts') ?? root(styles), 'font')[Number(xf?.getAttribute('fontId') ?? 0)]
  const fontPt = Number(font ? (child(font, 'sz')?.getAttribute('val') ?? 11) : 11)
  const wrap = (xf && child(xf, 'alignment')?.getAttribute('wrapText')) === '1'
  return { fontPt, wrap }
}

/**
 * ¿Cabe el texto en la celda (o su rango combinado)? Sin ajuste de texto, Excel deja que el texto
 * invada las celdas vacías de la derecha, así que se suman mientras estén vacías y sin combinar.
 */
export async function fitsInCell(pkg: Pkg, doc: XDoc, sst: SharedStrings, geo: SheetGeometry, ref: string, text: string): Promise<boolean> {
  const range = mergedRangeAt(doc, ref)
  const { fontPt, wrap } = await cellStyleOf(pkg, doc, ref)
  if (!wrap && range.from.row === range.to.row) {
    const lastCol = Math.max(...descendants(doc, 'c').map((c) => parseRef(c.getAttribute('r') ?? 'A1').col))
    let to = range.to.col
    while (to < lastCol) {
      const next = `${indexToCol(to + 1)}${range.from.row + 1}`
      const m = mergedRangeAt(doc, next)
      if (readCellText(doc, sst, next) !== '' || m.from.col !== m.to.col || m.from.row !== m.to.row) break
      to++
    }
    return textFits(geo, { from: range.from, to: { ...range.to, col: to } }, fontPt, text, false)
  }
  return textFits(geo, range, fontPt, text, wrap)
}

/** Ancho aproximado de un texto en em (Calibri): angostas 0,27; anchas 0,8; mayúsculas 0,57; el resto 0,5 (promedios medidos en calibrib.ttf). */
export function anchoEm(text: string): number {
  let em = 0
  for (const ch of text) em += /[ijlI.,:;'|!()/ -]/.test(ch) ? 0.27 : /[MWmw@%]/.test(ch) ? 0.8 : /\p{Lu}/u.test(ch) ? 0.57 : 0.5
  return em
}

/**
 * Estimación conservadora de si un texto cabe en su celda o rango combinado.
 * Calibri: ancho por letra según `anchoEm`; interlineado ≈ 1,2 em. Solo sirve para avisar, nunca cambia la hoja.
 */
export function textFits(geo: SheetGeometry, range: Range, fontPt: number, text: string, wrap: boolean): boolean {
  let widthPx = 0
  for (let c = range.from.col; c <= range.to.col; c++) widthPx += geo.colPxOf(c)
  let heightPt = 0
  for (let r = range.from.row; r <= range.to.row; r++) heightPt += geo.rowPtOf(r)
  const emPx = fontPt * (96 / 72)
  const lines = wrap ? Math.max(1, Math.floor(heightPt / (fontPt * 1.2))) : 1
  return anchoEm(text) * emPx <= Math.max(emPx, widthPx - 2) * lines
}
