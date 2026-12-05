// Lista las celdas del Formato Taller cuyo texto probablemente no cabe, para varios archivos a la vez
// (p. ej. la ficha original y su export). Mismo criterio que el aviso del exportador (fitsInCell).
// Uso: node scripts/overflow-report.ts a.xlsx b.xlsx …
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { Pkg, sheetPath } from '../src/lib/xlsx-patch/pkg.ts'
import { SharedStrings, fitsInCell, readCellText } from '../src/lib/xlsx-patch/cells.ts'
import { SheetGeometry } from '../src/lib/xlsx-patch/geometry.ts'
import { formatoTaller } from '../src/lib/xlsx-patch/formato-taller.ts'

const files = process.argv.slice(2)
if (!files.length) throw new Error('Uso: node scripts/overflow-report.ts archivo.xlsx …')

const rows = new Map<string, string[]>() // ref → una columna por archivo
for (const [i, f] of files.entries()) {
  const pkg = await Pkg.open(new Uint8Array(readFileSync(f)))
  const sst = await SharedStrings.open(pkg)
  const cache = new Map<string, Awaited<ReturnType<typeof pkg.xml>>>()
  for (const t of formatoTaller.cells) {
    const path = await sheetPath(pkg, t.sheet)
    const doc = cache.get(path) ?? (await pkg.xml(path))
    cache.set(path, doc)
    const text = readCellText(doc, sst, t.ref)
    if (!text || (await fitsInCell(pkg, doc, sst, new SheetGeometry(doc), t.ref, text))) continue
    const row = rows.get(t.ref) ?? files.map(() => '')
    row[i] = `no cabe (${text.length} car.)`
    rows.set(t.ref, row)
  }
}

console.log(`| Celda | ${files.map((f) => basename(f)).join(' | ')} |`)
console.log(`|---|${files.map(() => '---').join('|')}|`)
for (const [ref, cols] of rows) console.log(`| ${ref} | ${cols.map((c) => c || 'cabe').join(' | ')} |`)
if (!rows.size) console.log('| (ninguna) | |')
