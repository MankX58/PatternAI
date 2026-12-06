// Mis datos (2i): las medidas propias y las fichas son datos personales. La usuaria puede descargarlo todo
// en un JSON o borrarlo todo; borrar la usuaria arrastra en cascada todas las tablas con owner_id.
import { eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import type { Db } from './db/client.ts'
import { brand, clienta, sheet, sheetImage, sheetVersion, user } from './db/schema.ts'
import { json, parseJson, type SessionUser } from './http.ts'
import { consume } from './rate-limit.ts'

export async function exportarMisDatos(db: Db, u: SessionUser) {
  await consume(db, u.id, 'write')
  const [cuenta] = await db.select({ nombre: user.name, email: user.email, creada: user.createdAt }).from(user).where(eq(user.id, u.id))
  const [marca] = await db.select({ nombre: brand.nombre, datos: brand.datos }).from(brand).where(eq(brand.ownerId, u.id))
  const fichas = await db.select({ id: sheet.id, rev: sheet.rev, doc: sheet.doc, creada: sheet.createdAt, editada: sheet.updatedAt }).from(sheet).where(eq(sheet.ownerId, u.id))
  const ids = fichas.map((f) => f.id)
  const versiones = ids.length ? await db.select({ ficha: sheetVersion.sheetId, rev: sheetVersion.rev, doc: sheetVersion.doc, fecha: sheetVersion.createdAt }).from(sheetVersion).where(inArray(sheetVersion.sheetId, ids)) : []
  const imagenes = await db.select({ ficha: sheetImage.sheetId, ranura: sheetImage.slot, tipo: sheetImage.mime, base64: sheetImage.data }).from(sheetImage).where(eq(sheetImage.ownerId, u.id))
  const clientas = await db.select({ id: clienta.id, nombre: clienta.nombre, notas: clienta.notas, tomas: clienta.tomas, creada: clienta.createdAt, editada: clienta.updatedAt }).from(clienta).where(eq(clienta.ownerId, u.id))
  const datos = { exportado: new Date().toISOString(), cuenta, marca: marca ? { ...(marca.datos as object | null), nombre: marca.nombre } : null, clientas, fichas, versiones, imagenes }
  return json(datos, { headers: { 'content-disposition': 'attachment; filename="confeccia-mis-datos.json"', 'cache-control': 'private, no-store' } })
}

const confirmacion = z.object({ confirmar: z.literal('BORRAR') }).strict()

export async function borrarMisDatos(db: Db, u: SessionUser, req: Request) {
  await parseJson(req, confirmacion)
  await db.delete(user).where(eq(user.id, u.id))
  return new Response(null, { status: 204 })
}
