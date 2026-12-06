// Export fiel: edita el xlsx original de la plantilla (no lo recrea). Ver PLAN.md §4.1.
import { Pkg, sheetPath, type XDoc } from './pkg.ts'
import { SharedStrings, countSharedStringCells, fitsInCell, writeCell, type CellValue } from './cells.ts'
import { SheetGeometry, parseRange } from './geometry.ts'
import { SheetDrawing, type Spec } from './drawing.ts'
import { addExtraSheets, type ExtraSheet } from './extra-sheets.ts'
import type { ImageInput } from './image.ts'
import { sanitizeMetadata, syncAppSheets } from './metadata.ts'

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
  /** Autor de docProps y de los comentarios (la marca de la usuaria). Por defecto, "ConfeccIA". */
  author?: string
}

export interface ExportResult {
  bytes: Uint8Array
  warnings: string[]
  /** Campos (`field` del mapping) cuyo texto puede no caber en su celda: el editor lleva a ellos. */
  overflow: string[]
}

export async function exportWorkbook(template: Uint8Array, mapping: Mapping, fill: Fill): Promise<ExportResult> {
  const pkg = await Pkg.open(template)
  const warnings: string[] = []
  const overflow: string[] = []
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
    if (typeof out === 'string' && out && !(await fitsInCell(pkg, s.doc, sst, s.geo, t.ref, out))) {
      warnings.push(`El texto de ${t.ref} (${t.field}) puede no caber en su celda; revisa el alto de fila.`)
      overflow.push(t.field)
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
  sst.blankUnused(allSheets)

  // 5. Metadatos: sin nombres ni rutas de la plantilla; app.xml con las hojas reales.
  await sanitizeMetadata(pkg, fill.author?.trim() || 'ConfeccIA')
  await syncAppSheets(pkg)

  return { bytes: await pkg.save(), warnings, overflow }
}
