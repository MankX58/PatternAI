// Hojas adicionales (avíos y procesos, orden operacional, costos). Son nuestras, no del formato
// de la usuaria: se generan como partes nuevas y sus estilos se AGREGAN al final de styles.xml.
import { NS, Pkg, REL, addRel, child, children, descendants, ensureContentType, root, type XEl } from './pkg.ts'
import { indexToCol } from './geometry.ts'

/** Valor, o fórmula con su valor ya calculado (caché: LibreOffice no recalcula al abrir un xlsx). */
export type Cell = string | number | null | { f: string; v: number; money?: true }

export interface Block {
  title: string
  /** formula: fórmula por fila con {r} = número de fila, p. ej. "B{r}*C{r}". El valor de la fila queda como caché. */
  columns: { header: string; kind?: 'text' | 'number' | 'money' | 'money2'; formula?: string }[]
  rows: Cell[][]
  /** Fila de total opcional: etiqueta + SUMA de la última columna (fórmula; el valor calculado queda como caché). */
  total?: { label: string; kind?: 'number' | 'money' }
  /** Solo el PDF (3l): anchos propios del bloque y alto mínimo de fila en mm (espacio para escribir a mano). */
  widths?: number[]
  altoMin?: number
}

export interface ExtraSheet {
  name: string // ≤ 31 caracteres
  title: string
  meta?: [string, string][] // pares etiqueta/valor bajo el título
  widths?: number[] // en caracteres
  blocks: Block[]
}

interface StyleIds {
  title: number
  label: number
  header: number
  text: number
  number: number
  money: number
  /** Moneda con 2 decimales (precio por metro de hilo). */
  money2: number
  section: number
  total: number
  totalNumber: number
}

const INVALID_NAME = /[[\]:*?/\\]/

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Agrega fuentes, rellenos, bordes, formato de moneda y xfs al final de styles.xml. */
async function appendStyles(pkg: Pkg): Promise<StyleIds> {
  const doc = await pkg.xml('xl/styles.xml')
  const ss = root(doc)
  const list = (name: string, before: string[]): XEl => {
    let el = child(ss, name)
    if (!el) {
      el = doc.createElementNS(NS.main, name)
      const next = children(ss).find((c) => before.includes(c.localName ?? '')) ?? null
      ss.insertBefore(el, next)
    }
    return el
  }
  const add = (parent: XEl, xml: string): number => {
    const frag = pkg.newXml(`<x xmlns="${NS.main}">${xml}</x>`)
    const node = doc.importNode(children(root(frag))[0] as XEl, true)
    parent.appendChild(node)
    const n = children(parent).length
    parent.setAttribute('count', String(n))
    return n - 1
  }

  // numFmt de moneda COP sin decimales.
  const numFmts = list('numFmts', ['fonts', 'fills', 'borders', 'cellStyleXfs', 'cellXfs'])
  const usedIds = children(numFmts).map((n) => Number(n.getAttribute('numFmtId')))
  const moneyId = Math.max(163, ...usedIds) + 1
  add(numFmts, `<numFmt numFmtId="${moneyId}" formatCode="&quot;$&quot;\\ #,##0"/>`)
  add(numFmts, `<numFmt numFmtId="${moneyId + 1}" formatCode="&quot;$&quot;\\ #,##0.00"/>`)

  const fonts = list('fonts', [])
  const fTitle = add(fonts, '<font><b/><sz val="16"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>')
  const fBold = add(fonts, '<font><b/><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>')
  const fBody = add(fonts, '<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>')

  const fills = list('fills', [])
  const fillHeader = add(fills, '<fill><patternFill patternType="solid"><fgColor rgb="FFC4E5C0"/><bgColor indexed="64"/></patternFill></fill>')
  const fillSection = add(fills, '<fill><patternFill patternType="solid"><fgColor rgb="FFC9DAF8"/><bgColor indexed="64"/></patternFill></fill>')

  const borders = list('borders', [])
  const thin = add(borders, '<border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border>')

  const xfs = list('cellXfs', [])
  const xf = (font: number, fill: number, border: number, numFmt = 0, align = '') =>
    add(
      xfs,
      `<xf numFmtId="${numFmt}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyFont="1"` +
        `${fill ? ' applyFill="1"' : ''}${border ? ' applyBorder="1"' : ''}${numFmt ? ' applyNumberFormat="1"' : ''}` +
        `${align ? ` applyAlignment="1">${align}</xf>` : '/>'}`,
    )
  const wrap = '<alignment vertical="center" wrapText="1"/>'
  const ids: StyleIds = {
    title: xf(fTitle, 0, 0, 0, '<alignment horizontal="center" vertical="center"/>'),
    label: xf(fBold, 0, thin, 0, wrap),
    header: xf(fBold, fillHeader, thin, 0, '<alignment horizontal="center" vertical="center" wrapText="1"/>'),
    text: xf(fBody, 0, thin, 0, wrap),
    number: xf(fBody, 0, thin, 0, '<alignment horizontal="right" vertical="center"/>'),
    money: xf(fBody, 0, thin, moneyId, '<alignment horizontal="right" vertical="center"/>'),
    money2: xf(fBody, 0, thin, moneyId + 1, '<alignment horizontal="right" vertical="center"/>'),
    section: xf(fBold, fillSection, thin, 0, '<alignment horizontal="left" vertical="center"/>'),
    total: xf(fBold, 0, thin, moneyId, '<alignment horizontal="right" vertical="center"/>'),
    totalNumber: xf(fBold, 0, thin, 0, '<alignment horizontal="right" vertical="center"/>'),
  }
  pkg.touch('xl/styles.xml')
  return ids
}

const valor = (c: Cell | undefined) => (typeof c === 'number' ? c : c !== null && typeof c === 'object' ? c.v : 0)

/** Fila de cada bloque (encabezado, primera fila de datos y total) según cómo sheetXml arma la hoja. */
export function filas(sheet: ExtraSheet): { datos: number; total: number }[] {
  let r = 2 + (sheet.meta?.length ?? 0)
  return sheet.blocks.map((b) => {
    const datos = r + 3 // fila en blanco, sección y encabezado
    r = datos + b.rows.length
    const total = r
    if (b.total) r++
    return { datos, total }
  })
}

function sheetXml(sheet: ExtraSheet, st: StyleIds): string {
  const ncols = Math.max(2, ...sheet.blocks.map((b) => b.columns.length))
  const last = indexToCol(ncols - 1)
  const rows: string[] = []
  const merges: string[] = [`A1:${last}1`]
  let r = 1
  const cell = (ref: string, v: Cell, s: number, f?: string) => {
    if (v !== null && typeof v === 'object') return cell(ref, v.v, s, v.f)
    if (f) return `<c r="${ref}" s="${s}"><f>${esc(f)}</f>${typeof v === 'number' ? `<v>${v}</v>` : ''}</c>`
    if (v === null || v === '') return `<c r="${ref}" s="${s}"/>`
    if (typeof v === 'number') return `<c r="${ref}" s="${s}"><v>${v}</v></c>`
    return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
  }
  const fillRow = (cells: string[], ht?: number) => {
    rows.push(`<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>${cells.join('')}</row>`)
    r++
  }
  const blank = (s: number, from: number) => Array.from({ length: ncols - from }, (_, i) => cell(`${indexToCol(from + i)}${r}`, null, s))

  fillRow([cell(`A${r}`, sheet.title, st.title)], 26)
  for (const [k, v] of sheet.meta ?? []) {
    merges.push(`B${r}:${last}${r}`)
    fillRow([cell(`A${r}`, k, st.label), cell(`B${r}`, v, st.text), ...blank(st.text, 2)])
  }
  for (const b of sheet.blocks) {
    r++ // fila en blanco entre bloques
    merges.push(`A${r}:${last}${r}`)
    fillRow([cell(`A${r}`, b.title, st.section), ...blank(st.section, 1)])
    fillRow(b.columns.map((c, i) => cell(`${indexToCol(i)}${r}`, c.header, st.header)), 30)
    const firstData = r
    for (const row of b.rows) {
      fillRow(
        b.columns.map((c, i) => {
          const v = row[i] ?? null
          const s = c.kind === 'money2' ? st.money2 : c.kind === 'money' || (typeof v === 'object' && v?.money) ? st.money : c.kind === 'number' || typeof v === 'number' ? st.number : st.text
          return cell(`${indexToCol(i)}${r}`, v, s, c.formula?.replaceAll('{r}', String(r)))
        }),
      )
    }
    if (b.total) {
      const lastCol = b.columns.length - 1
      const col = indexToCol(lastCol)
      const labelEnd = indexToCol(lastCol - 1)
      const sum = b.rows.reduce((acc, row) => acc + valor(row[lastCol]), 0)
      const cached = Math.round(sum * 1e6) / 1e6
      const formula = b.rows.length ? `SUM(${col}${firstData}:${col}${r - 1})` : undefined
      if (lastCol >= 2) merges.push(`A${r}:${labelEnd}${r}`)
      fillRow([
        cell(`A${r}`, b.total.label, st.label),
        ...Array.from({ length: lastCol - 1 }, (_, i) => cell(`${indexToCol(i + 1)}${r}`, null, st.label)),
        cell(`${col}${r}`, cached, (b.total.kind ?? b.columns[lastCol]?.kind) === 'money' ? st.total : st.totalNumber, formula),
      ])
    }
  }
  const widths = sheet.widths ?? []
  const cols = Array.from({ length: ncols }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${widths[i] ?? 18}" customWidth="1"/>`).join('')
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<worksheet xmlns="${NS.main}" xmlns:r="${NS.r}">` +
    `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<dimension ref="A1:${last}${r - 1}"/>` +
    `<sheetViews><sheetView workbookViewId="0"/></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="15"/>` +
    `<cols>${cols}</cols>` +
    `<sheetData>${rows.join('')}</sheetData>` +
    `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` +
    `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>` +
    `<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>` +
    `</worksheet>`
  )
}

export async function addExtraSheets(pkg: Pkg, sheets: ExtraSheet[]): Promise<void> {
  if (sheets.length === 0) return
  const wb = await pkg.xml('xl/workbook.xml')
  const sheetsEl = descendants(wb, 'sheets')[0]
  if (!sheetsEl) throw new Error('workbook.xml sin <sheets>')
  const existing = new Set(children(sheetsEl, 'sheet').map((s) => (s.getAttribute('name') ?? '').toLowerCase()))
  const st = await appendStyles(pkg)

  for (const sheet of sheets) {
    if (sheet.name.length > 31 || INVALID_NAME.test(sheet.name)) throw new Error(`Nombre de hoja inválido: ${sheet.name}`)
    if (existing.has(sheet.name.toLowerCase())) throw new Error(`Ya existe una hoja "${sheet.name}"`)
    existing.add(sheet.name.toLowerCase())

    let n = 1
    while (pkg.has(`xl/worksheets/sheet${n}.xml`)) n++
    const path = `xl/worksheets/sheet${n}.xml`
    pkg.setXml(path, pkg.newXml(sheetXml(sheet, st)))
    await ensureContentType(pkg, {
      partName: `/${path}`,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml',
    })
    const rid = await addRel(pkg, 'xl/workbook.xml', REL.worksheet, `worksheets/sheet${n}.xml`)
    const ids = children(sheetsEl, 'sheet').map((s) => Number(s.getAttribute('sheetId') ?? 0))
    const el = wb.createElementNS(NS.main, 'sheet')
    el.setAttribute('name', sheet.name)
    el.setAttribute('sheetId', String(Math.max(0, ...ids) + 1))
    el.setAttributeNS(NS.r, 'r:id', rid)
    sheetsEl.appendChild(el)
  }
  pkg.touch('xl/workbook.xml')
}
