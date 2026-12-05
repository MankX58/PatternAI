// Acceso al paquete OOXML (zip) con XML parseado bajo demanda.
// Regla: una parte solo se re-serializa si se modificó; las demás se copian byte a byte.
import JSZip from 'jszip'
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'

export const NS = {
  main: 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  rel: 'http://schemas.openxmlformats.org/package/2006/relationships',
  ct: 'http://schemas.openxmlformats.org/package/2006/content-types',
  xdr: 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
} as const

export const REL = {
  worksheet: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet',
  drawing: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing',
  image: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image',
} as const

export type XDoc = ReturnType<DOMParser['parseFromString']>
export type XEl = NonNullable<XDoc['documentElement']>

const parser = new DOMParser({
  onError: (level, msg) => {
    if (level !== 'warning') throw new Error(`XML inválido: ${msg}`)
  },
})

export class Pkg {
  private docs = new Map<string, XDoc>()
  private dirty = new Set<string>()
  readonly zip: JSZip
  private constructor(zip: JSZip) {
    this.zip = zip
  }

  static async open(bytes: Uint8Array): Promise<Pkg> {
    return new Pkg(await JSZip.loadAsync(bytes))
  }

  has(path: string): boolean {
    return this.zip.file(path) !== null || this.docs.has(path)
  }

  paths(): string[] {
    return Object.keys(this.zip.files).filter((p) => !this.zip.files[p]?.dir)
  }

  async xml(path: string): Promise<XDoc> {
    let doc = this.docs.get(path)
    if (!doc) {
      const f = this.zip.file(path)
      if (!f) throw new Error(`Falta la parte ${path}`)
      doc = parser.parseFromString(await f.async('string'), 'text/xml')
      this.docs.set(path, doc)
    }
    return doc
  }

  /** Registra una parte XML nueva o marca una existente como modificada. */
  setXml(path: string, doc: XDoc): void {
    this.docs.set(path, doc)
    this.dirty.add(path)
  }

  touch(path: string): void {
    this.dirty.add(path)
  }

  newXml(text: string): XDoc {
    return parser.parseFromString(text, 'text/xml')
  }

  setBinary(path: string, bytes: Uint8Array): void {
    this.zip.file(path, bytes, { createFolders: false })
  }

  remove(path: string): void {
    this.zip.remove(path)
    this.docs.delete(path)
    this.dirty.delete(path)
  }

  async save(): Promise<Uint8Array> {
    const ser = new XMLSerializer()
    for (const path of this.dirty) {
      const doc = this.docs.get(path)
      if (!doc) continue
      let text = ser.serializeToString(doc)
      if (!text.startsWith('<?xml')) text = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + text
      this.zip.file(path, text, { createFolders: false })
    }
    // Sin entradas de carpeta: Excel no las crea y algunos lectores las tratan como partes.
    for (const p of Object.keys(this.zip.files)) if (this.zip.files[p]?.dir) Reflect.deleteProperty(this.zip.files, p) // zip.remove() borraría también su contenido
    return this.zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } })
  }
}

// ---------- utilidades DOM ----------

export function children(el: XEl, localName?: string): XEl[] {
  const out: XEl[] = []
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1 && (!localName || (n as XEl).localName === localName)) out.push(n as XEl)
  }
  return out
}

export function child(el: XEl, localName: string): XEl | undefined {
  return children(el, localName)[0]
}

export function descendants(el: XEl | XDoc, localName: string): XEl[] {
  return Array.from(el.getElementsByTagNameNS('*', localName)) as XEl[]
}

export function root(doc: XDoc): XEl {
  const r = doc.documentElement
  if (!r) throw new Error('Documento XML vacío')
  return r
}

// ---------- rutas y relaciones ----------

export function dirOf(path: string): string {
  return path.slice(0, path.lastIndexOf('/') + 1)
}

export function relsPathOf(path: string): string {
  const i = path.lastIndexOf('/')
  return `${path.slice(0, i + 1)}_rels/${path.slice(i + 1)}.rels`
}

/** Resuelve un Target relativo ("../media/image1.png") contra la carpeta de la parte. */
export function resolveTarget(fromPath: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1)
  const parts = (dirOf(fromPath) + target).split('/')
  const out: string[] = []
  for (const p of parts) {
    if (p === '..') out.pop()
    else if (p !== '.' && p !== '') out.push(p)
  }
  return out.join('/')
}

export function relativeTarget(fromPath: string, toPath: string): string {
  const from = dirOf(fromPath).split('/').filter(Boolean)
  const to = toPath.split('/')
  let i = 0
  while (i < from.length && i < to.length - 1 && from[i] === to[i]) i++
  return '../'.repeat(from.length - i) + to.slice(i).join('/')
}

export interface Rel {
  id: string
  type: string
  target: string
  el: XEl
}

export async function readRels(pkg: Pkg, partPath: string): Promise<{ doc: XDoc; rels: Rel[] }> {
  const path = relsPathOf(partPath)
  if (!pkg.has(path)) {
    const doc = pkg.newXml(`<Relationships xmlns="${NS.rel}"/>`)
    pkg.setXml(path, doc)
    return { doc, rels: [] }
  }
  const doc = await pkg.xml(path)
  const rels = children(root(doc), 'Relationship').map((el) => ({
    id: el.getAttribute('Id') ?? '',
    type: el.getAttribute('Type') ?? '',
    target: el.getAttribute('Target') ?? '',
    el,
  }))
  return { doc, rels }
}

export async function addRel(pkg: Pkg, partPath: string, type: string, target: string): Promise<string> {
  const { doc, rels } = await readRels(pkg, partPath)
  const used = new Set(rels.map((r) => r.id))
  let n = rels.length + 1
  while (used.has(`rId${n}`)) n++
  const id = `rId${n}`
  const el = doc.createElementNS(NS.rel, 'Relationship')
  el.setAttribute('Id', id)
  el.setAttribute('Type', type)
  el.setAttribute('Target', target)
  root(doc).appendChild(el)
  pkg.touch(relsPathOf(partPath))
  return id
}

/** Todas las partes que alguna relación del paquete referencia (para detectar huérfanos). */
export async function referencedParts(pkg: Pkg): Promise<Set<string>> {
  const out = new Set<string>()
  for (const p of pkg.paths().filter((x) => x.endsWith('.rels'))) {
    const owner = p.replace(/_rels\/([^/]+)\.rels$/, '$1')
    const doc = await pkg.xml(p)
    for (const el of children(root(doc), 'Relationship')) {
      if (el.getAttribute('TargetMode') === 'External') continue
      out.add(resolveTarget(owner, el.getAttribute('Target') ?? ''))
    }
  }
  return out
}

export async function ensureContentType(
  pkg: Pkg,
  opts: { extension: string; contentType: string } | { partName: string; contentType: string },
): Promise<void> {
  const doc = await pkg.xml('[Content_Types].xml')
  const types = root(doc)
  if ('extension' in opts) {
    const ext = opts.extension.toLowerCase()
    if (children(types, 'Default').some((d) => d.getAttribute('Extension')?.toLowerCase() === ext)) return
    const el = doc.createElementNS(NS.ct, 'Default')
    el.setAttribute('Extension', ext)
    el.setAttribute('ContentType', opts.contentType)
    const firstOverride = child(types, 'Override')
    types.insertBefore(el, firstOverride ?? null)
  } else {
    if (children(types, 'Override').some((d) => d.getAttribute('PartName') === opts.partName)) return
    const el = doc.createElementNS(NS.ct, 'Override')
    el.setAttribute('PartName', opts.partName)
    el.setAttribute('ContentType', opts.contentType)
    types.appendChild(el)
  }
  pkg.touch('[Content_Types].xml')
}

/** Ruta de la hoja (xl/worksheets/sheetN.xml) por nombre visible. */
export async function sheetPath(pkg: Pkg, name: string): Promise<string> {
  const wb = await pkg.xml('xl/workbook.xml')
  const sheet = descendants(wb, 'sheet').find((s) => s.getAttribute('name') === name)
  if (!sheet) throw new Error(`La plantilla no tiene la hoja "${name}"`)
  const rid = sheet.getAttributeNS(NS.r, 'id')
  const { rels } = await readRels(pkg, 'xl/workbook.xml')
  const rel = rels.find((r) => r.id === rid)
  if (!rel) throw new Error(`Relación rota para la hoja "${name}"`)
  return resolveTarget('xl/workbook.xml', rel.target)
}
