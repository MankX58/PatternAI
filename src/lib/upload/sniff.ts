// Identifica una hoja de cálculo subida por su contenido (magic bytes), nunca por la extensión.
import JSZip from 'jszip'

export type SheetKind = 'xlsx' | 'csv'

export type SniffResult =
  | { ok: true; kind: SheetKind }
  | { ok: false; reason: 'xls' | 'macro' | 'unknown'; message: string }

const MESSAGES = {
  xls:
    'Este archivo es de una versión antigua de Excel (.xls) o está protegido con contraseña. ' +
    'Ábrelo en Excel y usa Archivo → Guardar como → Libro de Excel (.xlsx), sin contraseña, y súbelo de nuevo.',
  macro:
    'Este archivo tiene macros (.xlsm). Por seguridad no se aceptan. ' +
    'Guárdalo como Libro de Excel (.xlsx) y súbelo de nuevo.',
  unknown: 'No reconocemos este archivo como una hoja de cálculo. Sube un .xlsx o un .csv.',
} as const

const fail = (reason: keyof typeof MESSAGES): SniffResult => ({ ok: false, reason, message: MESSAGES[reason] })

export async function sniffSpreadsheet(bytes: Uint8Array): Promise<SniffResult> {
  // OLE2 (Compound File): .xls de Excel 97-2003 y también .xlsx cifrados con contraseña.
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) return fail('xls')

  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    let zip: JSZip
    try {
      zip = await JSZip.loadAsync(bytes)
    } catch {
      return fail('unknown')
    }
    if (Object.keys(zip.files).some((p) => /vbaProject\.bin$/i.test(p))) return fail('macro')
    const ct = (await zip.file('[Content_Types].xml')?.async('string')) ?? ''
    if (/macroEnabled/i.test(ct)) return fail('macro')
    return zip.file('xl/workbook.xml') ? { ok: true, kind: 'xlsx' } : fail('unknown')
  }

  // CSV: texto sin bytes nulos y con algún separador en la primera línea.
  const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 4096))
  if (!head.includes('\u0000') && /^[^\n]*[,;\t][^\n]*/.test(head)) return { ok: true, kind: 'csv' }
  return fail('unknown')
}
