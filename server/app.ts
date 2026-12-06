// Router de la API: una sola función de Vercel (api/index.ts) atiende todas las rutas /api/*.
// Las dependencias se inyectan y se crean bajo demanda: los tests usan PGlite y una auth de prueba.
import { timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { marca } from '../shared/schemas/marca.ts'
import type { Auth } from './auth.ts'
import type { Db } from './db/client.ts'
import { brand } from './db/schema.ts'
import type { AiEnv } from './env.ts'
import { GoogleGenAI } from '@google/genai'
import { analizarFoto } from './ai-foto.ts'
import { checkAi, type GenAiLike } from './health-ai.ts'
import { HttpError, errorResponse, json, parseJson, requireUser } from './http.ts'
import { consume } from './rate-limit.ts'
import { createSheet, deleteImage, deleteSheet, duplicateSheet, exportSheet, getImage, getSheet, listSheets, putImage, putSheet } from './sheets.ts'
import { borrarMisDatos, exportarMisDatos } from './mis-datos.ts'
import { borrarClienta, crearClienta, guardarClienta, listarClientas } from './clientas.ts'

export interface Deps {
  db: () => Db
  auth: () => Auth
  aiEnv: () => AiEnv
  genai?: (apiKey: string) => GenAiLike
}

function bearerMatches(req: Request, token: string): boolean {
  const got = Buffer.from((req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, ''))
  const want = Buffer.from(token)
  return got.length === want.length && timingSafeEqual(got, want)
}

export function createApp(deps: Deps) {
  return async function handle(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname.replace(/\/+$/, '')
    const method = req.method
    try {
      if (path.startsWith('/api/auth/') || path === '/api/auth') return await deps.auth().handler(req)

      if (path === '/api/health' && method === 'GET') {
        try {
          await deps.db().execute('select 1')
          return json({ ok: true, db: 'ok' })
        } catch {
          return json({ ok: false, db: 'error' }, { status: 503 })
        }
      }

      if (path === '/api/health/ai' && method === 'GET') {
        let env: AiEnv
        try {
          env = deps.aiEnv()
        } catch {
          // Sin detalles para quien llama: los nombres de las variables quedan en el log del servidor.
          console.error('IA sin configurar')
          return json({ ok: false, error: 'ai_not_configured' }, { status: 503 })
        }
        if (!bearerMatches(req, env.HEALTH_TOKEN)) throw new HttpError(401, 'unauthorized', 'Token inválido.')
        const health = await checkAi(env, deps.genai)
        return json(health, { status: health.ok ? 200 : 503 })
      }

      if (path === '/api/ai/foto') {
        if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Método no permitido.')
        const user = await requireUser(deps.auth(), req)
        return await analizarFoto(deps.db(), user, req, deps.aiEnv, deps.genai ?? ((apiKey) => new GoogleGenAI({ apiKey })))
      }

      if (path === '/api/brand') {
        const user = await requireUser(deps.auth(), req)
        const db = deps.db()
        if (method === 'GET') {
          const [row] = await db.select({ nombre: brand.nombre, datos: brand.datos }).from(brand).where(eq(brand.ownerId, user.id)).limit(1)
          // Sin `datos` la marca solo tiene nombre: la app pide el resto antes de la primera ficha desde un preset.
          return json({ brand: row ? { ...(row.datos as object | null), nombre: row.nombre } : null })
        }
        if (method === 'PUT') {
          await consume(db, user.id, 'write')
          const { nombre, ...datos } = await parseJson(req, marca)
          await db
            .insert(brand)
            .values({ ownerId: user.id, nombre, datos })
            .onConflictDoUpdate({ target: brand.ownerId, set: { nombre, datos } })
          return json({ brand: { ...datos, nombre } })
        }
        throw new HttpError(405, 'method_not_allowed', 'Método no permitido.')
      }

      // Mis datos: todo lo de la usuaria en un JSON, o borrarlo todo (cuenta incluida).
      if (path === '/api/me/export' || path === '/api/me') {
        const user = await requireUser(deps.auth(), req)
        if (path === '/api/me/export' && method === 'GET') return await exportarMisDatos(deps.db(), user)
        if (path === '/api/me' && method === 'DELETE') return await borrarMisDatos(deps.db(), user, req)
        throw new HttpError(405, 'method_not_allowed', 'Método no permitido.')
      }

      // Clientas (4c): /api/clientas y /api/clientas/:id.
      const mc = /^\/api\/clientas(?:\/([^/]+))?$/.exec(path)
      if (mc) {
        const user = await requireUser(deps.auth(), req)
        const db = deps.db()
        const id = mc[1]
        if (!id && method === 'GET') return await listarClientas(db, user)
        if (!id && method === 'POST') return await crearClienta(db, user, req)
        if (id && method === 'PUT') return await guardarClienta(db, user, id, req)
        if (id && method === 'DELETE') return await borrarClienta(db, user, id)
        throw new HttpError(405, 'method_not_allowed', 'Método no permitido.')
      }

      // /api/sheets, /api/sheets/:id, /api/sheets/:id/export|duplicate, /api/sheets/:id/images/:slot
      const m = /^\/api\/sheets(?:\/([^/]+)(?:\/(export|duplicate)|\/images\/([^/]+))?)?$/.exec(path)
      if (m) {
        const [, id, exp, slot] = m
        const user = await requireUser(deps.auth(), req)
        const db = deps.db()
        if (!id) {
          if (method === 'GET') return await listSheets(db, user)
          if (method === 'POST') return await createSheet(db, user, req)
        } else if (exp === 'duplicate') {
          if (method === 'POST') return await duplicateSheet(db, user, id)
        } else if (exp) {
          if (method === 'GET') return await exportSheet(db, user, id)
        } else if (slot) {
          if (method === 'GET') return await getImage(db, user, id, slot)
          if (method === 'PUT') return await putImage(db, user, id, slot, req)
          if (method === 'DELETE') return await deleteImage(db, user, id, slot)
        } else {
          if (method === 'GET') return await getSheet(db, user, id)
          if (method === 'PUT') return await putSheet(db, user, id, req)
          if (method === 'DELETE') return await deleteSheet(db, user, id)
        }
        throw new HttpError(405, 'method_not_allowed', 'Método no permitido.')
      }

      throw new HttpError(404, 'not_found', 'Ruta no encontrada.')
    } catch (e) {
      return errorResponse(e)
    }
  }
}
