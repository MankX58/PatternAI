// Clientas (4c): listar, crear, guardar y borrar. Toda consulta filtra por owner_id de la sesión; las medidas son
// datos personales y no salen de aquí (nunca van a Gemini).
import { and, asc, count, eq } from 'drizzle-orm'
import { z } from 'zod'
import { clienta as esquema, type Clienta } from '../shared/schemas/clienta.ts'
import type { Db } from './db/client.ts'
import { clienta } from './db/schema.ts'
import { HttpError, json, parseJson, type SessionUser } from './http.ts'
import { consume } from './rate-limit.ts'

/** Tope de clientas por usuaria (la lista se trae entera). */
export const MAX_CLIENTAS = 500

const noEsta = () => new HttpError(404, 'not_found', 'No encontramos esa clienta.')
const fila = (r: typeof clienta.$inferSelect) => ({ id: r.id, nombre: r.nombre, notas: r.notas, tomas: r.tomas as Clienta['tomas'], editada: r.updatedAt.toISOString() })

export async function listarClientas(db: Db, u: SessionUser) {
  const rows = await db.select().from(clienta).where(eq(clienta.ownerId, u.id)).orderBy(asc(clienta.nombre)).limit(MAX_CLIENTAS)
  return json({ clientas: rows.map(fila) })
}

export async function crearClienta(db: Db, u: SessionUser, req: Request) {
  await consume(db, u.id, 'write')
  const c = await parseJson(req, esquema)
  const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(clienta).where(eq(clienta.ownerId, u.id))
  if (n >= MAX_CLIENTAS) throw new HttpError(409, 'limite', `Puedes guardar hasta ${MAX_CLIENTAS} clientas.`)
  const [r] = await db.insert(clienta).values({ ownerId: u.id, ...c }).returning()
  if (!r) throw new HttpError(500, 'error', 'No se pudo guardar.')
  return json({ clienta: fila(r) }, { status: 201 })
}

export async function guardarClienta(db: Db, u: SessionUser, id: string, req: Request) {
  if (!z.uuid().safeParse(id).success) throw noEsta()
  await consume(db, u.id, 'write')
  const c = await parseJson(req, esquema)
  const [r] = await db.update(clienta).set(c).where(and(eq(clienta.id, id), eq(clienta.ownerId, u.id))).returning()
  if (!r) throw noEsta()
  return json({ clienta: fila(r) })
}

export async function borrarClienta(db: Db, u: SessionUser, id: string) {
  if (!z.uuid().safeParse(id).success) throw noEsta()
  await consume(db, u.id, 'write')
  const r = await db.delete(clienta).where(and(eq(clienta.id, id), eq(clienta.ownerId, u.id))).returning({ id: clienta.id })
  if (!r.length) throw noEsta()
  return new Response(null, { status: 204 })
}
