// Dibujos de una hoja: cuadros de texto e imágenes (xl/drawings/drawingN.xml).
import {
  NS,
  Pkg,
  REL,
  addRel,
  child,
  children,
  descendants,
  ensureContentType,
  readRels,
  referencedParts,
  relativeTarget,
  resolveTarget,
  root,
  type XDoc,
  type XEl,
} from './pkg.ts'
import { SheetGeometry, type Range } from './geometry.ts'
import { imageInfo, type ImageInput } from './image.ts'

export interface Spec {
  label: string
  text: string
}

/** Orden de CT_Worksheet: <drawing> va antes de estos elementos. */
const AFTER_DRAWING = ['legacyDrawing', 'legacyDrawingHF', 'drawingHF', 'picture', 'oleObjects', 'controls', 'webPublishItems', 'tableParts', 'extLst']


export class SheetDrawing {
  private readonly pkg: Pkg
  readonly path: string
  readonly doc: XDoc
  private constructor(pkg: Pkg, path: string, doc: XDoc) {
    this.pkg = pkg
    this.path = path
    this.doc = doc
  }

  /** Abre el dibujo de la hoja; si no existe y create=true, lo crea en el orden correcto del esquema. */
  static async forSheet(pkg: Pkg, sheetPath: string, sheetDoc: XDoc, create: boolean): Promise<SheetDrawing | null> {
    const ws = root(sheetDoc)
    const drawingEl = child(ws, 'drawing')
    if (drawingEl) {
      const rid = drawingEl.getAttributeNS(NS.r, 'id')
      const { rels } = await readRels(pkg, sheetPath)
      const rel = rels.find((r) => r.id === rid)
      if (!rel) throw new Error('Relación de dibujo rota')
      const path = resolveTarget(sheetPath, rel.target)
      return new SheetDrawing(pkg, path, await pkg.xml(path))
    }
    if (!create) return null

    let n = 1
    while (pkg.has(`xl/drawings/drawing${n}.xml`)) n++
    const path = `xl/drawings/drawing${n}.xml`
    const doc = pkg.newXml(`<xdr:wsDr xmlns:xdr="${NS.xdr}" xmlns:a="${NS.a}"/>`)
    pkg.setXml(path, doc)
    await ensureContentType(pkg, { partName: `/${path}`, contentType: 'application/vnd.openxmlformats-officedocument.drawing+xml' })
    const rid = await addRel(pkg, sheetPath, REL.drawing, relativeTarget(sheetPath, path))

    const el = sheetDoc.createElementNS(NS.main, 'drawing')
    el.setAttributeNS(NS.r, 'r:id', rid)
    const next = children(ws).find((c) => AFTER_DRAWING.includes(c.localName ?? '')) ?? null
    ws.insertBefore(el, next)
    pkg.touch(sheetPath)
    return new SheetDrawing(pkg, path, doc)
  }

  private anchors(): XEl[] {
    return children(root(this.doc)).filter((a) => /Anchor$/.test(a.localName ?? ''))
  }

  // ---------- cuadro de texto ----------

  setTextbox(shapeName: string, specs: Spec[]): void {
    const sp = descendants(this.doc, 'sp').find((s) => descendants(s, 'cNvPr')[0]?.getAttribute('name') === shapeName)
    if (!sp) throw new Error(`No se encontró el cuadro de texto "${shapeName}"`)
    const body = child(sp, 'txBody')
    if (!body) throw new Error(`"${shapeName}" no tiene texto`)
    const paras = children(body, 'p')
    // Molde: el primer párrafo con dos runs (etiqueta en negrita + texto).
    const mold = paras.find((p) => children(p, 'r').length >= 2) ?? paras[0]
    if (!mold) throw new Error(`"${shapeName}" no tiene párrafos de molde`)
    const [labelRun, textRun] = children(mold, 'r')
    for (const p of paras) body.removeChild(p)

    for (const spec of specs) {
      const p = mold.cloneNode(true) as XEl
      for (const r of children(p, 'r')) p.removeChild(r)
      const endPara = child(p, 'endParaRPr') ?? null
      if (labelRun) p.insertBefore(this.run(labelRun, `${spec.label}:`), endPara)
      if (spec.text) p.insertBefore(this.run(textRun ?? labelRun ?? mold, ` ${spec.text}`, !textRun), endPara)
      body.appendChild(p)
    }
    if (specs.length === 0) body.appendChild(this.doc.createElementNS(NS.a, 'a:p'))
    this.pkg.touch(this.path)
  }

  private run(mold: XEl, text: string, unbold = false): XEl {
    const r = mold.cloneNode(true) as XEl
    if (unbold) child(r, 'rPr')?.removeAttribute('b')
    const t = child(r, 't') ?? (r.appendChild(this.doc.createElementNS(NS.a, 'a:t')) as XEl)
    while (t.firstChild) t.removeChild(t.firstChild)
    t.appendChild(this.doc.createTextNode(text))
    if (/^\s|\s$/.test(text)) t.setAttribute('xml:space', 'preserve')
    return r
  }

  // ---------- imágenes ----------

  /** Imagen (xdr:pic) cuyo anclaje se superpone más con el rango del slot. */
  findPicture(slot: Range): XEl | undefined {
    let best: { a: XEl; area: number } | undefined
    for (const a of this.anchors()) {
      if (!child(a, 'pic')) continue
      const from = child(a, 'from')
      const to = child(a, 'to')
      if (!from) continue
      const n = (el: XEl | undefined, k: string) => Number(el ? (child(el, k)?.textContent ?? 0) : 0)
      const c0 = n(from, 'col')
      const r0 = n(from, 'row')
      const c1 = to ? n(to, 'col') : c0
      const r1 = to ? n(to, 'row') : r0
      const w = Math.min(c1, slot.to.col) - Math.max(c0, slot.from.col) + 1
      const h = Math.min(r1, slot.to.row) - Math.max(r0, slot.from.row) + 1
      if (w > 0 && h > 0 && (!best || w * h > best.area)) best = { a, area: w * h }
    }
    return best?.a
  }

  async placeImage(slot: Range, image: ImageInput, geo: SheetGeometry, name: string, padding = 0.03): Promise<void> {
    const info = imageInfo(image.bytes)
    // Siempre una parte NUEVA con nombre estándar imageN (algunos lectores, como ExcelJS, solo reconocen [a-z0-9]).
    const fileExt = info.type === 'png' ? 'png' : 'jpeg'
    let n = 1
    while (this.pkg.has(`xl/media/image${n}.png`) || this.pkg.has(`xl/media/image${n}.jpeg`) || this.pkg.has(`xl/media/image${n}.jpg`)) n++
    const media = `xl/media/image${n}.${fileExt}`
    this.pkg.setBinary(media, image.bytes)
    await ensureContentType(this.pkg, { extension: fileExt, contentType: `image/${info.type}` })

    // Tamaño "contain" centrado dentro del slot, con margen.
    const { cx: slotW, cy: slotH } = geo.rangeSizeEmu(slot)
    const availW = slotW * (1 - 2 * padding)
    const availH = slotH * (1 - 2 * padding)
    const scale = Math.min(availW / info.width, availH / info.height)
    const cx = Math.round(info.width * scale)
    const cy = Math.round(info.height * scale)
    const pos = geo.locate(slot.from, (slotW - cx) / 2, (slotH - cy) / 2)

    const old = this.findPicture(slot)
    let pic: XEl
    let oldRid: string | null = null
    if (old) {
      pic = child(old, 'pic') as XEl
      oldRid = descendants(pic, 'blip')[0]?.getAttributeNS(NS.r, 'embed') ?? null
    } else {
      pic = this.newPic(name)
    }
    // oneCellAnchor: posición atada a la celda y tamaño absoluto (cx, cy) → la proporción es exacta
    // aunque Excel calcule el ancho de columna distinto a nosotros.
    const anchor = this.doc.createElementNS(NS.xdr, 'xdr:oneCellAnchor')
    const from = this.doc.createElementNS(NS.xdr, 'xdr:from')
    for (const [k, v] of [['col', pos.col], ['colOff', pos.colOff], ['row', pos.row], ['rowOff', pos.rowOff]] as const) {
      const e = this.doc.createElementNS(NS.xdr, `xdr:${k}`)
      e.appendChild(this.doc.createTextNode(String(v)))
      from.appendChild(e)
    }
    const ext = this.doc.createElementNS(NS.xdr, 'xdr:ext')
    ext.setAttribute('cx', String(cx))
    ext.setAttribute('cy', String(cy))
    anchor.appendChild(from)
    anchor.appendChild(ext)
    if (pic.parentNode) pic.parentNode.removeChild(pic)
    anchor.appendChild(pic)
    anchor.appendChild(this.doc.createElementNS(NS.xdr, 'xdr:clientData'))
    if (old) root(this.doc).replaceChild(anchor, old)
    else root(this.doc).appendChild(anchor)

    // xfrm coherente con el tamaño nuevo (algunos lectores lo usan).
    const xfrm = descendants(pic, 'xfrm')[0]
    const xext = xfrm ? child(xfrm, 'ext') : undefined
    xext?.setAttribute('cx', String(cx))
    xext?.setAttribute('cy', String(cy))

    // Relación a la imagen nueva: se reutiliza el rId (cambiando su Target) o se crea uno.
    const blip = descendants(pic, 'blip')[0] as XEl
    const target = relativeTarget(this.path, media)
    const { rels } = await readRels(this.pkg, this.path)
    const rel = oldRid ? rels.find((r) => r.id === oldRid) : undefined
    if (rel) {
      const shared = (await this.ridUses(oldRid ?? '')) > 1
      if (shared) blip.setAttributeNS(NS.r, 'r:embed', await addRel(this.pkg, this.path, REL.image, target))
      else {
        const before = resolveTarget(this.path, rel.target)
        rel.el.setAttribute('Target', target)
        this.pkg.touch(this.relsPath())
        await this.dropIfOrphan(before)
      }
    } else {
      blip.setAttributeNS(NS.r, 'r:embed', await addRel(this.pkg, this.path, REL.image, target))
    }
    this.pkg.touch(this.path)
  }

  async removeImage(slot: Range): Promise<void> {
    const old = this.findPicture(slot)
    if (!old) return
    const rid = descendants(old, 'blip')[0]?.getAttributeNS(NS.r, 'embed') ?? ''
    root(this.doc).removeChild(old)
    this.pkg.touch(this.path)
    if ((await this.ridUses(rid)) === 0) {
      const { rels } = await readRels(this.pkg, this.path)
      const rel = rels.find((r) => r.id === rid)
      if (rel) {
        rel.el.parentNode?.removeChild(rel.el)
        this.pkg.touch(this.relsPath())
        await this.dropIfOrphan(resolveTarget(this.path, rel.target))
      }
    }
  }

  private relsPath(): string {
    const i = this.path.lastIndexOf('/')
    return `${this.path.slice(0, i + 1)}_rels/${this.path.slice(i + 1)}.rels`
  }

  private async ridUses(rid: string): Promise<number> {
    return descendants(this.doc, 'blip').filter((b) => b.getAttributeNS(NS.r, 'embed') === rid).length
  }

  private async dropIfOrphan(part: string): Promise<void> {
    if (!(await referencedParts(this.pkg)).has(part)) this.pkg.remove(part)
  }

  private newPic(name: string): XEl {
    const ids = descendants(this.doc, 'cNvPr').map((e) => Number(e.getAttribute('id') ?? 0))
    const id = Math.max(1, ...ids) + 1
    const frag = this.pkg.newXml(
      `<xdr:pic xmlns:xdr="${NS.xdr}" xmlns:a="${NS.a}" xmlns:r="${NS.r}">` +
        `<xdr:nvPicPr><xdr:cNvPr id="${id}" name="${name.replace(/[<&"]/g, '')}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>` +
        `<xdr:blipFill><a:blip r:embed=""/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>` +
        `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>` +
        `</xdr:pic>`,
    )
    return this.doc.importNode(root(frag), true) as XEl
  }
}
