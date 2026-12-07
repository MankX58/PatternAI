// Fichas: crear, listar, leer, guardar (con control de concurrencia por `rev`), imágenes y export al xlsx.
// Toda consulta filtra por owner_id de la sesión.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { IMAGE_MAX_BYTES, fichaDoc, imageSlot, nuevaFicha, slotGuardado, type FichaDoc, type ImageSlot, type SlotGuardado } from '../shared/schemas/ficha.ts'
import { exportWorkbook, type CellValue, type Fill } from '../src/lib/xlsx-patch/index.ts'
import { formatoTaller } from '../src/lib/xlsx-patch/formato-taller.ts'
import { imageInfo } from '../src/lib/xlsx-patch/image.ts'
import { armarCosteo, completarCosteo, escandallo } from '../src/costos/escandallo.ts'
import { hojaCorte, hojasCosto } from '../src/costos/hojas.ts'
import { misCostos } from '../shared/schemas/costos.ts'
import { cargarTabla } from './costos.ts'
import type { Db } from './db/client.ts'
import { brand, sheet, sheetImage, sheetVersion } from './db/schema.ts'
import { HttpError, json, parseJson, type SessionUser } from './http.ts'
import { consume } from './rate-limit.ts'

const postBody = z.object({ doc: fichaDoc }).strict()
const putBody = z.object({ rev: z.number().int().min(1), doc: fichaDoc }).strict()

const notFound = () => new HttpError(404, 'not_found', 'No encontramos esa ficha.')

async function own(db: Db, user: SessionUser, id: string) {
  if (!z.uuid().safeParse(id).success) throw notFound()
  const [row] = await db.select().from(sheet).where(and(eq(sheet.id, id), eq(sheet.ownerId, user.id))).limit(1)
  if (!row) throw notFound()
  return row
}

async function slots(db: Db, user: SessionUser, id: string): Promise<SlotGuardado[]> {
  const rows = await db
    .select({ slot: sheetImage.slot })
    .from(sheetImage)
    .where(and(eq(sheetImage.sheetId, id), eq(sheetImage.ownerId, user.id)))
  return rows.map((r) => r.slot as SlotGuardado)
}

export async function listSheets(db: Db, user: SessionUser) {
  const rows = await db
    .select({ id: sheet.id, rev: sheet.rev, doc: sheet.doc, updatedAt: sheet.updatedAt })
    .from(sheet)
    .where(eq(sheet.ownerId, user.id))
    .orderBy(desc(sheet.updatedAt))
    .limit(200) // ponytail: sin paginar; paginar cuando una usuaria pase de 200 fichas
  // Para reconocer cada ficha en la lista: qué dibujo tiene (el limpio, si existe), sus colores y de qué patrón salió.
  const imgs = await db
    .select({ sheetId: sheetImage.sheetId, slot: sheetImage.slot })
    .from(sheetImage)
    .where(and(eq(sheetImage.ownerId, user.id), inArray(sheetImage.slot, ['plano', 'plano.base'])))
  const imagen = new Map<string, SlotGuardado>()
  for (const i of imgs) if (i.slot === 'plano.base' || !imagen.has(i.sheetId)) imagen.set(i.sheetId, i.slot as SlotGuardado)
  // Las tallas van en el resumen para sugerirlas en la próxima ficha (3e).
  return json({
    sheets: rows.map((r) => {
      const d = r.doc as FichaDoc
      return {
        id: r.id,
        rev: r.rev,
        updatedAt: r.updatedAt,
        meta: d.meta,
        tallas: d.tallas,
        colores: d.variantes.map((v) => v.base).filter((v) => v.color.trim() || v.codigo.trim()).map(({ color, codigo }) => ({ color, codigo })),
        patron: d.origen?.nombre ?? null,
        imagen: imagen.get(r.id) ?? null,
      }
    }),
  })
}

/** Sin cuerpo: ficha en blanco. Con `{ doc }`: ficha ya armada en el navegador desde un preset (2h). */
export async function createSheet(db: Db, user: SessionUser, req: Request) {
  await consume(db, user.id, 'write')
  const doc = req.headers.get('content-type')?.includes('json') ? (await parseJson(req, postBody)).doc : nuevaFicha()
  const rows = await db.insert(sheet).values({ ownerId: user.id, doc }).returning({ id: sheet.id, rev: sheet.rev })
  return json({ ...rows[0], doc, images: [] }, { status: 201 })
}

export async function getSheet(db: Db, user: SessionUser, id: string) {
  const row = await own(db, user, id)
  return json({ id: row.id, rev: row.rev, doc: row.doc, updatedAt: row.updatedAt, images: await slots(db, user, id) })
}

/** Guarda si `rev` coincide con la de la BD; si no, 409 con la versión actual (otra pestaña o equipo guardó antes). */
export async function putSheet(db: Db, user: SessionUser, id: string, req: Request) {
  await own(db, user, id)
  await consume(db, user.id, 'write')
  const body = await parseJson(req, putBody)
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(sheet)
      .set({ doc: body.doc, rev: body.rev + 1, updatedAt: new Date() })
      .where(and(eq(sheet.id, id), eq(sheet.ownerId, user.id), eq(sheet.rev, body.rev)))
      .returning({ rev: sheet.rev, updatedAt: sheet.updatedAt })
    if (!row) {
      const [current] = await tx.select({ rev: sheet.rev, doc: sheet.doc }).from(sheet).where(eq(sheet.id, id))
      return json({ error: 'conflict', message: 'La ficha cambió en otra ventana.', current }, { status: 409 })
    }
    // ponytail: una versión por guardado; agrupar los autoguardados cuando el historial pese
    await tx.insert(sheetVersion).values({ sheetId: id, rev: row.rev, doc: body.doc, autor: user.email })
    return json({ rev: row.rev, updatedAt: row.updatedAt })
  })
}

function parseSlot(raw: string): SlotGuardado {
  const r = slotGuardado.safeParse(raw)
  if (!r.success) throw new HttpError(404, 'not_found', 'Ranura de imagen desconocida.')
  return r.data
}

/** Imagen cruda (PNG o JPEG por magic bytes, ≤ 4 MB). El cliente ya la reencodó sin EXIF. */
export async function putImage(db: Db, user: SessionUser, id: string, rawSlot: string, req: Request) {
  const slot = parseSlot(rawSlot)
  await own(db, user, id)
  await consume(db, user.id, 'write')
  if (Number(req.headers.get('content-length') ?? 0) > IMAGE_MAX_BYTES) throw new HttpError(413, 'too_large', 'La imagen pesa más de 4 MB.')
  const bytes = new Uint8Array(await req.arrayBuffer())
  if (bytes.length > IMAGE_MAX_BYTES) throw new HttpError(413, 'too_large', 'La imagen pesa más de 4 MB.')
  let mime: 'image/png' | 'image/jpeg'
  try {
    mime = imageInfo(bytes).type === 'png' ? 'image/png' : 'image/jpeg'
  } catch {
    throw new HttpError(415, 'unsupported_media_type', 'Sube una imagen PNG o JPEG.')
  }
  const data = Buffer.from(bytes).toString('base64')
  await db
    .insert(sheetImage)
    .values({ sheetId: id, slot, ownerId: user.id, mime, data })
    .onConflictDoUpdate({ target: [sheetImage.sheetId, sheetImage.slot], set: { mime, data } })
  return json({ slot })
}

export async function getImage(db: Db, user: SessionUser, id: string, rawSlot: string) {
  const slot = parseSlot(rawSlot)
  await own(db, user, id)
  const [img] = await db
    .select({ mime: sheetImage.mime, data: sheetImage.data })
    .from(sheetImage)
    .where(and(eq(sheetImage.sheetId, id), eq(sheetImage.slot, slot), eq(sheetImage.ownerId, user.id)))
  if (!img) throw new HttpError(404, 'not_found', 'Sin imagen.')
  return new Response(Buffer.from(img.data, 'base64'), { headers: { 'content-type': img.mime, 'cache-control': 'private, no-store' } })
}

export async function deleteImage(db: Db, user: SessionUser, id: string, rawSlot: string) {
  const slot = parseSlot(rawSlot)
  await own(db, user, id)
  await db.delete(sheetImage).where(and(eq(sheetImage.sheetId, id), eq(sheetImage.slot, slot), eq(sheetImage.ownerId, user.id)))
  return new Response(null, { status: 204 })
}

/** Variante (2i): copia la ficha con sus imágenes; el número de ficha lleva " (copia)" para no confundirlas. */
export async function duplicateSheet(db: Db, user: SessionUser, id: string) {
  const row = await own(db, user, id)
  await consume(db, user.id, 'write')
  const doc = fichaDoc.parse(row.doc)
  if (doc.meta.ficha) doc.meta.ficha = `${doc.meta.ficha.slice(0, 22)} (copia)`
  return db.transaction(async (tx) => {
    const [nueva] = await tx.insert(sheet).values({ ownerId: user.id, doc }).returning({ id: sheet.id, rev: sheet.rev })
    if (!nueva) throw new Error('insert sin fila')
    const imgs = await tx.select().from(sheetImage).where(and(eq(sheetImage.sheetId, id), eq(sheetImage.ownerId, user.id)))
    if (imgs.length) await tx.insert(sheetImage).values(imgs.map((i) => ({ sheetId: nueva.id, slot: i.slot, ownerId: user.id, mime: i.mime, data: i.data })))
    return json({ ...nueva, doc, images: imgs.map((i) => i.slot) }, { status: 201 })
  })
}

/** Borra la ficha con su historial y sus imágenes (cascada). */
export async function deleteSheet(db: Db, user: SessionUser, id: string) {
  await own(db, user, id)
  await consume(db, user.id, 'write')
  await db.delete(sheet).where(and(eq(sheet.id, id), eq(sheet.ownerId, user.id)))
  return new Response(null, { status: 204 })
}

let template: Promise<Uint8Array> | undefined
// En Vercel el archivo viaja con la función (vercel.json → functions.includeFiles).
const loadTemplate = () => (template ??= readFile(join(process.cwd(), 'server/templates/formato-taller.xlsx')).then((b) => new Uint8Array(b)))

/** Todos los campos del mapping: lo vacío limpia el texto de ejemplo de la plantilla. */
export function fichaToFill(doc: FichaDoc, images: Partial<Record<ImageSlot, Uint8Array>>, author: string | undefined): Fill {
  const cells: Record<string, CellValue> = {}
  for (const [k, v] of Object.entries(doc.meta)) cells[`meta.${k}`] = v
  // La fecha llega como AAAA-MM-DD (input date); en la ficha va como DD/MM/AAAA.
  cells['meta.fecha'] = doc.meta.fecha.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1')
  for (let i = 0; i < 7; i++) {
    cells[`tallas.${i}.nombre`] = doc.tallas[i]?.nombre ?? ''
    cells[`tallas.${i}.cantidad`] = doc.tallas[i]?.cantidad ?? null
  }
  cells['curvaColor.color'] = doc.curvaColor.color
  cells['curvaColor.cantidad'] = doc.curvaColor.cantidad
  doc.variantes.forEach((v, i) => {
    for (const rol of ['base', 'comp'] as const) for (const k of ['color', 'codigo', 'hilo'] as const) cells[`variantes.${i}.${rol}.${k}`] = v[rol][k]
  })
  const specs = doc.specs.filter((s) => s.label.trim() || s.text.trim())
  return {
    cells,
    textboxes: { 'plano.specs': specs },
    images: Object.fromEntries(imageSlot.options.map((s) => [s, images[s] ? { bytes: images[s] } : null])),
    author,
  }
}

const fileName = (doc: FichaDoc) =>
  `ficha-${(doc.meta.ficha || 'sin-numero').normalize('NFD').replace(/[^\w-]+/g, '-').slice(0, 40)}.xlsx`

export async function exportSheet(db: Db, user: SessionUser, id: string) {
  const row = await own(db, user, id)
  await consume(db, user.id, 'write')
  const doc = fichaDoc.parse(row.doc)
  const imgs = await db
    .select({ slot: sheetImage.slot, data: sheetImage.data })
    .from(sheetImage)
    .where(and(eq(sheetImage.sheetId, id), eq(sheetImage.ownerId, user.id)))
  const images = Object.fromEntries(imgs.map((i) => [i.slot, new Uint8Array(Buffer.from(i.data, 'base64'))]))
  const [b] = await db.select({ nombre: brand.nombre, datos: brand.datos }).from(brand).where(eq(brand.ownerId, user.id)).limit(1)
  // Las tres hojas (3h) con la foto de precios de la ficha; una ficha de antes de la 3g se costea con los de hoy.
  const tabla = await cargarTabla()
  const mc = misCostos.safeParse((b?.datos as { costos?: unknown } | null)?.costos ?? {}).data
  const costeo = doc.costeo ? completarCosteo(doc, tabla, mc, doc.costeo) : armarCosteo(doc, tabla, mc, new Date().toISOString().slice(0, 10))
  const corte = hojaCorte(doc)
  const fill = { ...fichaToFill(doc, images, b?.nombre || undefined), extraSheets: [...(corte ? [corte] : []), ...hojasCosto(doc, escandallo(doc, costeo), costeo)] }
  const { bytes, overflow } = await exportWorkbook(await loadTemplate(), formatoTaller, fill)
  // Los campos cuyo texto puede no caber van en una cabecera: el editor avisa y lleva a ellos (3j).
  return new Response(bytes as Uint8Array<ArrayBuffer>, {
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': `attachment; filename="${fileName(doc)}"`,
      'cache-control': 'private, no-store',
      'x-avisos': overflow.join(','),
    },
  })
}
