import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import ExcelJS from 'exceljs'
import { DOMParser } from '@xmldom/xmldom'
import { exportWorkbook, type Fill } from '../../src/lib/xlsx-patch/index.ts'
import { formatoTaller } from '../../src/lib/xlsx-patch/formato-taller.ts'
import { imageInfo } from '../../src/lib/xlsx-patch/image.ts'
import { sniffSpreadsheet } from '../../src/lib/upload/sniff.ts'
import { PALETTES, SKETCH_PORTRAIT, SPECS, sampleFill } from './sample.ts'

const FIXTURE = new Uint8Array(readFileSync('tests/fixtures/formato-taller.xlsx'))
const OUT_DIR = 'tmp/export'
mkdirSync(OUT_DIR, { recursive: true })

type Zip = Map<string, Uint8Array>
async function unzip(bytes: Uint8Array): Promise<Zip> {
  const z = await JSZip.loadAsync(bytes)
  const m: Zip = new Map()
  for (const [p, f] of Object.entries(z.files)) if (!f.dir) m.set(p, await f.async('uint8array'))
  return m
}
const text = (z: Zip, p: string) => new TextDecoder().decode(z.get(p) ?? new Uint8Array())
const xml = (z: Zip, p: string) => new DOMParser().parseFromString(text(z, p), 'text/xml')
const byLocal = (d: ReturnType<typeof xml>, name: string) => Array.from(d.getElementsByTagNameNS('*', name))

/** ref → { s, valor legible } de la hoja 1. */
function cells(z: Zip, sheet = 'xl/worksheets/sheet1.xml') {
  const sst = byLocal(xml(z, 'xl/sharedStrings.xml'), 'si').map((si) => byLocal(si as never, 't').map((t) => t.textContent).join(''))
  const out = new Map<string, { s: string | null; v: string }>()
  for (const c of byLocal(xml(z, sheet), 'c')) {
    const v = byLocal(c as never, 'v')[0]?.textContent ?? ''
    out.set(c.getAttribute('r') ?? '', { s: c.getAttribute('s'), v: c.getAttribute('t') === 's' ? (sst[Number(v)] ?? '') : v })
  }
  return out
}

let original: Zip
let full: { bytes: Uint8Array; warnings: string[] }
let exported: Zip

beforeAll(async () => {
  original = await unzip(FIXTURE)
  full = await exportWorkbook(FIXTURE, formatoTaller, sampleFill())
  exported = await unzip(full.bytes)
  writeFileSync(`${OUT_DIR}/formato-taller-completo.xlsx`, full.bytes)

  // Variante mínima: sin hojas extra, solo la paleta 1 y el plano reemplazado.
  const min: Fill = { ...sampleFill(), extraSheets: [], images: { plano: { bytes: SKETCH_PORTRAIT }, 'paleta.0': { bytes: PALETTES[0]! } } }
  writeFileSync(`${OUT_DIR}/formato-taller-minimo.xlsx`, (await exportWorkbook(FIXTURE, formatoTaller, min)).bytes)
})

describe('export fiel al Formato Taller', () => {
  it('copia byte a byte todas las partes que no debe tocar', () => {
    const touched = new Set([
      'xl/worksheets/sheet1.xml',
      'xl/sharedStrings.xml',
      'xl/drawings/drawing1.xml',
      'xl/drawings/_rels/drawing1.xml.rels',
      '[Content_Types].xml',
      'xl/workbook.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/media/image1.png', // reemplazada → se elimina por huérfana
    ])
    const untouched = [...original.keys()].filter((p) => !touched.has(p))
    expect(untouched).toEqual(
      expect.arrayContaining(['xl/comments1.xml', 'xl/drawings/vmlDrawing1.vml', 'xl/theme/theme1.xml', 'docProps/core.xml', 'docProps/app.xml', 'xl/worksheets/_rels/sheet1.xml.rels']),
    )
    for (const p of untouched) expect(Buffer.compare(Buffer.from(exported.get(p)!), Buffer.from(original.get(p)!)), p).toBe(0)
  })

  it('solo cambian las celdas del mapping y se conservan todos los estilos', () => {
    const before = cells(original)
    const after = cells(exported)
    const mapped = new Set(formatoTaller.cells.map((c) => c.ref))
    for (const [ref, b] of before) {
      expect(after.get(ref)?.s, `estilo de ${ref}`).toBe(b.s)
      if (!mapped.has(ref)) expect(after.get(ref)?.v, `valor de ${ref}`).toBe(b.v)
    }
  })

  it('escribe celdas etiqueta + valor con el prefijo original', () => {
    const c = cells(exported)
    expect(c.get('A3')?.v).toBe('MARCA    Taller Demo')
    expect(c.get('G3')?.v).toBe('LÍNEA : Beachwear - Femenino')
    expect(c.get('E2')?.v).toBe('RESPONSABLE  : Diseñadora de prueba')
    expect(c.get('K2')?.v).toBe('FICHA No. 1/3')
    expect(c.get('A2')?.v).toBe('FECHA: 05/12/2026')
    expect(c.get('A5')?.v.startsWith('DESCRIPCIÓN : Vestido de baño')).toBe(true)
  })

  it('no altera los textos compartidos ni las celdas combinadas', () => {
    const c = cells(exported)
    for (const ref of ['A17', 'E17', 'I17']) expect(c.get(ref)?.v).toBe('TELA BASE')
    // Los <si> originales siguen idénticos y en el mismo orden (solo se agregan al final).
    const siBefore = byLocal(xml(original, 'xl/sharedStrings.xml'), 'si').map((s) => s.toString())
    const siAfter = byLocal(xml(exported, 'xl/sharedStrings.xml'), 'si').map((s) => s.toString())
    expect(siAfter.slice(0, siBefore.length)).toEqual(siBefore)
    const merges = (z: Zip) => byLocal(xml(z, 'xl/worksheets/sheet1.xml'), 'mergeCell').map((m) => m.getAttribute('ref'))
    expect(merges(exported)).toEqual(merges(original))
    const sst = xml(exported, 'xl/sharedStrings.xml').documentElement!
    expect(Number(sst.getAttribute('uniqueCount'))).toBe(siAfter.length)
  })

  it('escribe tallas y cantidades como números, y la séptima talla queda vacía', () => {
    const c = cells(exported)
    expect(['B9', 'C9', 'D9', 'E9', 'F9', 'G9'].map((r) => c.get(r)?.v)).toEqual(['S', 'M', 'L', 'XL', 'XXL', 'XXXL'])
    expect(c.get('H9')?.v).toBe('')
    expect(c.get('C10')?.v).toBe('20')
    const sheet = text(exported, 'xl/worksheets/sheet1.xml')
    expect(sheet).toMatch(/<c r="C10" s="12"><v>20<\/v><\/c>/)
  })

  it('rellena el cuadro de texto con etiqueta en negrita + texto, conservando su formato', () => {
    const d = xml(exported, 'xl/drawings/drawing1.xml')
    const sp = byLocal(d, 'sp')[0]!
    const paras = byLocal(sp as never, 'p')
    expect(paras).toHaveLength(SPECS.length)
    const runs = byLocal(paras[0] as never, 'r')
    expect(byLocal(runs[0] as never, 't')[0]?.textContent).toBe('Cuerpo:')
    expect(byLocal(runs[0] as never, 'rPr')[0]?.getAttribute('b')).toBe('1')
    expect(byLocal(runs[1] as never, 'rPr')[0]?.getAttribute('b')).toBeNull()
    expect(byLocal(runs[1] as never, 'rPr')[0]?.getAttribute('sz')).toBe(byLocal(runs[0] as never, 'rPr')[0]?.getAttribute('sz'))
    // relleno y anclaje del cuadro intactos
    expect(text(exported, 'xl/drawings/drawing1.xml')).toContain('<a:srgbClr val="0E2841"><a:lumMod val="10000"/>')
  })

  it('reemplaza el plano sin deformarlo y agrega las paletas 2 y 3', () => {
    const d = xml(exported, 'xl/drawings/drawing1.xml')
    const anchors = byLocal(d, 'oneCellAnchor')
    expect(anchors).toHaveLength(4) // plano + 3 paletas
    const rels = xml(exported, 'xl/drawings/_rels/drawing1.xml.rels')
    const target = (rid: string) => byLocal(rels, 'Relationship').find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target') ?? ''
    for (const a of anchors) {
      const ext = byLocal(a as never, 'ext').find((e) => e.parentNode === a)!
      const rid = byLocal(a as never, 'blip')[0]!.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed')!
      const media = exported.get(target(rid).replace('../', 'xl/'))
      expect(media, `media de ${rid}`).toBeDefined()
      const info = imageInfo(media!)
      const ratio = Number(ext.getAttribute('cx')) / Number(ext.getAttribute('cy'))
      expect(Math.abs(ratio / (info.width / info.height) - 1)).toBeLessThan(0.01)
    }
    // La imagen original (huérfana) se eliminó y su contenido no sobrevive: las 4 son imágenes nuevas.
    const originalMedia = Buffer.from(original.get('xl/media/image1.png')!)
    const media = [...exported.keys()].filter((p) => p.startsWith('xl/media/'))
    expect(media).toHaveLength(4)
    for (const m of media) expect(Buffer.compare(Buffer.from(exported.get(m)!), originalMedia)).not.toBe(0)
    expect(text(exported, '[Content_Types].xml')).toMatch(/Extension="png"/)
  })

  it('genera las hojas adicionales y no las incluye si están desactivadas', async () => {
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(full.bytes as never)
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Hoja1', 'AVÍOS Y PROCESOS', 'ORDEN OPERACIONAL', 'COSTOS'])
    const costos = wb.getWorksheet('COSTOS')!
    expect(costos.getCell('A1').value).toBe('FICHA DE COSTOS')
    expect(costos.getCell('D5').value).toBe(25200)
    expect(costos.getCell('D5').numFmt).toContain('#,##0')
    const ops = wb.getWorksheet('ORDEN OPERACIONAL')!
    expect(ops.getCell('B5').value).toBe('Unir costados')
    expect(ops.getCell('F8').value).toBe(5.7)
    expect(ops.getCell('F8').numFmt ?? '').not.toContain('$') // minutos, no dinero
    expect(costos.getCell('D7').numFmt).toContain('$')

    const min = new ExcelJS.Workbook()
    await min.xlsx.load(readFileSync(`${OUT_DIR}/formato-taller-minimo.xlsx`) as never)
    expect(min.worksheets.map((w) => w.name)).toEqual(['Hoja1'])
  })

  it('ExcelJS lee el resultado: valores, comentarios e imágenes', async () => {
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(full.bytes as never)
    const ws = wb.getWorksheet('Hoja1')!
    expect(ws.getCell('A3').value).toBe('MARCA    Taller Demo')
    expect(ws.getCell('A2').note).toBeTruthy()
    expect(ws.getImages()).toHaveLength(4)
  })

  it('no sobrescribe una celda con fórmula y lo avisa', async () => {
    const z = await JSZip.loadAsync(FIXTURE)
    const sheet = (await z.file('xl/worksheets/sheet1.xml')!.async('string')).replace('<c r="J10" s="12"/>', '<c r="J10" s="12"><f>SUM(B10:H10)</f><v>0</v></c>')
    z.file('xl/worksheets/sheet1.xml', sheet)
    const res = await exportWorkbook(await z.generateAsync({ type: 'uint8array' }), formatoTaller, sampleFill())
    expect(res.warnings.some((w) => w.includes('J10'))).toBe(true)
    expect(text(await unzip(res.bytes), 'xl/worksheets/sheet1.xml')).toContain('<f>SUM(B10:H10)</f>')
  })

  it('crea el dibujo si la hoja no tenía, antes de <legacyDrawing>', async () => {
    const z = await JSZip.loadAsync(FIXTURE)
    const sheet = (await z.file('xl/worksheets/sheet1.xml')!.async('string')).replace('<drawing r:id="rId1"/>', '')
    z.file('xl/worksheets/sheet1.xml', sheet)
    const rels = (await z.file('xl/worksheets/_rels/sheet1.xml.rels')!.async('string')).replace(/<Relationship Id="rId1"[^>]*\/>/, '')
    z.file('xl/worksheets/_rels/sheet1.xml.rels', rels)
    for (const p of ['xl/drawings/drawing1.xml', 'xl/drawings/_rels/drawing1.xml.rels', 'xl/media/image1.png']) z.remove(p)
    const res = await exportWorkbook(await z.generateAsync({ type: 'uint8array' }), formatoTaller, {
      cells: {},
      images: { 'paleta.1': { bytes: PALETTES[1]! } },
    })
    const out = await unzip(res.bytes)
    const ws = text(out, 'xl/worksheets/sheet1.xml')
    expect(ws.indexOf('<drawing ')).toBeGreaterThan(-1)
    expect(ws.indexOf('<drawing ')).toBeLessThan(ws.indexOf('<legacyDrawing'))
    expect(text(out, '[Content_Types].xml')).toContain('/xl/drawings/drawing1.xml')
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(res.bytes as never)
    expect(wb.getWorksheet('Hoja1')!.getImages()).toHaveLength(1)
  })

  it('quita una imagen si el slot llega en null', async () => {
    const res = await exportWorkbook(FIXTURE, formatoTaller, { cells: {}, images: { plano: null } })
    const out = await unzip(res.bytes)
    expect(byLocal(xml(out, 'xl/drawings/drawing1.xml'), 'pic')).toHaveLength(0)
    expect(byLocal(xml(out, 'xl/drawings/drawing1.xml'), 'sp')).toHaveLength(1) // el cuadro de texto sigue
    expect(out.has('xl/media/image1.png')).toBe(false)
  })

  it('avisa si un texto probablemente no cabe en su celda', async () => {
    const res = await exportWorkbook(FIXTURE, formatoTaller, { cells: { 'meta.marca': 'X'.repeat(200) } })
    expect(res.warnings.some((w) => w.includes('A3'))).toBe(true)
  })
})

describe('archivos subidos', () => {
  it('rechaza .xls (OLE2) con un mensaje amable', async () => {
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0])
    const r = await sniffSpreadsheet(ole)
    expect(r).toMatchObject({ ok: false, reason: 'xls' })
    expect(!r.ok && r.message).toContain('Guardar como')
  })

  it('rechaza libros con macros', async () => {
    const z = await JSZip.loadAsync(FIXTURE)
    z.file('xl/vbaProject.bin', new Uint8Array([1, 2, 3]))
    expect(await sniffSpreadsheet(await z.generateAsync({ type: 'uint8array' }))).toMatchObject({ ok: false, reason: 'macro' })
  })

  it('acepta .xlsx y .csv', async () => {
    expect(await sniffSpreadsheet(FIXTURE)).toEqual({ ok: true, kind: 'xlsx' })
    expect(await sniffSpreadsheet(new TextEncoder().encode('talla;pecho\nS;86\n'))).toEqual({ ok: true, kind: 'csv' })
  })
})

// Solo en local: tus archivos reales (reference/ está fuera de git).
const REFERENCE = 'reference'
describe.runIf(existsSync(REFERENCE))('archivos reales de reference/ (solo local)', () => {
  const files = existsSync(REFERENCE) ? readdirSync(REFERENCE).filter((f) => f.endsWith('.xlsx')) : []
  it.each(files)('%s se exporta y se vuelve a leer', async (f) => {
    const res = await exportWorkbook(new Uint8Array(readFileSync(`${REFERENCE}/${f}`)), formatoTaller, sampleFill())
    mkdirSync('tmp/export-reference', { recursive: true })
    writeFileSync(`tmp/export-reference/${f.replace('.xlsx', '')}-exportado.xlsx`, res.bytes)
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(res.bytes as never)
    expect(wb.getWorksheet('Hoja1')!.getCell('A3').value).toBe('MARCA    Taller Demo')
    expect(wb.getWorksheet('Hoja1')!.getImages()).toHaveLength(4)
  })
})
