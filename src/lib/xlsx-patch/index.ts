// Export fiel: edita el xlsx original de la plantilla (no lo recrea). Ver PLAN.md §4.1.
import { Pkg, sheetPath, type XDoc } from './pkg.ts'
import { SharedStrings, countSharedStringCells, fontSizeOf, mergedRangeAt, textFits, writeCell, type CellValue } from './cells.ts'
import { SheetGeometry, parseRange } from './geometry.ts'
import { SheetDrawing, type Spec } from './drawing.ts'
import { addExtraSheets, type ExtraSheet } from './extra-sheets.ts'
import type { ImageInput } from './image.ts'

export type { Spec, ExtraSheet, ImageInput, CellValue }

export interface CellTarget {
  sheet: string
  ref: string
  field: string
  /** prefix: la celda guarda "ETIQUETA + valor"; se escribe prefix + valor. */
  mode: 'value' | 'prefix'
  prefix?: string
}

export interface TextboxTarget {
  sheet: string
  shapeName: string
  field: string
}

export interface ImageTarget {
  sheet: string
  slot: string
  range: string
  padding?: number
}

export interface Mapping {
  cells: CellTarget[]
  textboxes: TextboxTarget[]
  images: ImageTarget[]
}

export interface Fill {
  cells: Record<string, CellValue | undefined>
  textboxes?: Record<string, Spec[] | undefined>
  /** undefined = no tocar; null = quitar la imagen del slot. */
  images?: Record<string, ImageInput | null | undefined>
  extraSheets?: ExtraSheet[]
}

export interface ExportResult {
  bytes: Uint8Array
  warnings: string[]
}

export async function exportWorkbook(template: Uint8Array, mapping: Mapping, fill: Fill): Promise<ExportResult> {
  const pkg = await Pkg.open(template)
  const warnings: string[] = []
  const sst = await SharedStrings.open(pkg)
  const sheets = new Map<string, { path: string; doc: XDoc; geo: SheetGeometry }>()
  const sheet = async (name: string) => {
    let s = sheets.get(name)
    if (!s) {
      const path = await sheetPath(pkg, name)
      const doc = await pkg.xml(path)
      s = { path, doc, geo: new SheetGeometry(doc) }
      sheets.set(name, s)
    }
    return s
  }

  // 1. Celdas
  for (const t of mapping.cells) {
    const value = fill.cells[t.field]
    if (value === undefined) continue
    const s = await sheet(t.sheet)
    const out: CellValue = t.mode === 'prefix' ? `${t.prefix ?? ''}${value ?? ''}` : value
    const res = writeCell(s.doc, sst, t.ref, out)
    if (res.skipped) warnings.push(res.skipped)
    pkg.touch(s.path)
    if (typeof out === 'string' && out) {
      const range = mergedRangeAt(s.doc, t.ref)
      const pt = await fontSizeOf(pkg, s.doc, t.ref)
      let h = 0
      for (let r = range.from.row; r <= range.to.row; r++) h += s.geo.rowPtOf(r)
      if (!textFits(s.geo, range, pt, out, h > pt * 1.6)) {
        warnings.push(`El texto de ${t.ref} (${t.field}) puede no caber en su celda; revisa el alto de fila.`)
      }
    }
  }

  // 2. Cuadros de texto
  for (const t of mapping.textboxes) {
    const specs = fill.textboxes?.[t.field]
    if (specs === undefined) continue
    const s = await sheet(t.sheet)
    const d = await SheetDrawing.forSheet(pkg, s.path, s.doc, false)
    if (!d) {
      warnings.push(`La hoja "${t.sheet}" no tiene el cuadro de texto "${t.shapeName}"`)
      continue
    }
    d.setTextbox(t.shapeName, specs)
  }

  // 3. Imágenes
  for (const t of mapping.images) {
    const img = fill.images?.[t.slot]
    if (img === undefined) continue
    const s = await sheet(t.sheet)
    const d = await SheetDrawing.forSheet(pkg, s.path, s.doc, img !== null)
    if (!d) continue
    if (img === null) await d.removeImage(parseRange(t.range))
    else await d.placeImage(parseRange(t.range), img, s.geo, `ConfeccIA ${t.slot}`, t.padding)
  }

  // 4. Hojas adicionales
  await addExtraSheets(pkg, fill.extraSheets ?? [])

  // count de sharedStrings = celdas t="s" en todas las hojas que usan la tabla compartida.
  const allSheets = await Promise.all(
    pkg.paths().filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/.test(p)).map((p) => pkg.xml(p)),
  )
  sst.setCount(countSharedStringCells(allSheets))

  return { bytes: await pkg.save(), warnings }
}
