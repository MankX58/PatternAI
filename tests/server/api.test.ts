// API de punta a punta contra Postgres en memoria (PGlite) con las migraciones reales.
// La auth es la misma configuración de producción + el plugin testUtils (solo aquí) para crear sesiones.
import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { eq } from 'drizzle-orm'
import { testUtils, type TestHelpers } from 'better-auth/plugins'
import { createApp, type Deps } from '../../server/app.ts'
import { createAuth } from '../../server/auth.ts'
import type { Db } from '../../server/db/client.ts'
import { brand, schema, user } from '../../server/db/schema.ts'
import { aiEnv, authEnv, type AiEnv } from '../../server/env.ts'
import { LIMITS, consume } from '../../server/rate-limit.ts'
import type { GenAiLike } from '../../server/health-ai.ts'

const BASE = 'http://localhost:3000'
const AUTH_ENV = authEnv({
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  BETTER_AUTH_URL: BASE,
  GOOGLE_CLIENT_ID: 'test-client',
  GOOGLE_CLIENT_SECRET: 'test-secret',
})
const AI_ENV: AiEnv = { GEMINI_MODEL_FAST: 'modelo-rapido', GEMINI_MODEL_PRO: 'modelo-pro', HEALTH_TOKEN: 't'.repeat(32), keys: ['k1', 'k2'] }

let db: Db
let auth: ReturnType<typeof createAuth>
let helpers: TestHelpers
let app: (req: Request) => Promise<Response>
let fakeGenai: (key: string) => GenAiLike = () => ({ models: { get: async () => ({}), countTokens: async () => ({}) } })

beforeAll(async () => {
  const client = new PGlite()
  db = drizzle({ client, schema }) as unknown as Db
  await migrate(drizzle({ client }), { migrationsFolder: 'drizzle' })
  auth = createAuth(db, AUTH_ENV, [testUtils()])
  helpers = ((await auth.$context) as unknown as { test: TestHelpers }).test
  const deps: Deps = { db: () => db, auth: () => auth, aiEnv: () => AI_ENV, genai: (k) => fakeGenai(k) }
  app = createApp(deps)
})

async function login(email: string) {
  const u = helpers.createUser({ email, name: email })
  await helpers.saveUser(u)
  const headers = await helpers.getAuthHeaders({ userId: u.id })
  return { id: u.id, headers }
}

const call = (path: string, init: RequestInit & { auth?: Headers } = {}) => {
  const headers = new Headers(init.headers)
  init.auth?.forEach((v, k) => headers.set(k, v))
  return app(new Request(`${BASE}${path}`, { ...init, headers }))
}
const putJson = (path: string, body: unknown, auth?: Headers) =>
  call(path, { method: 'PUT', body: JSON.stringify(body), headers: { 'content-type': 'application/json' }, auth })

describe('/api/health', () => {
  it('responde con la BD conectada', async () => {
    const r = await call('/api/health')
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, db: 'ok' })
  })

  it('404 en rutas desconocidas', async () => {
    expect((await call('/api/nada')).status).toBe(404)
  })
})

describe('sesión y aislamiento por usuaria (requireUser + owner_id)', () => {
  it('sin sesión: 401', async () => {
    const r = await call('/api/brand')
    expect(r.status).toBe(401)
    expect(await r.json()).toMatchObject({ error: 'unauthorized' })
  })

  it('cada usuaria solo ve y edita su marca', async () => {
    const a = await login('a@example.com')
    const b = await login('b@example.com')
    expect((await putJson('/api/brand', { nombre: 'Taller A' }, a.headers)).status).toBe(200)
    expect(await (await call('/api/brand', { auth: a.headers })).json()).toEqual({ brand: { nombre: 'Taller A' } })
    expect(await (await call('/api/brand', { auth: b.headers })).json()).toEqual({ brand: null })
    await putJson('/api/brand', { nombre: 'Taller B' }, b.headers)
    await putJson('/api/brand', { nombre: 'Taller A2' }, a.headers) // upsert: sigue siendo una sola fila
    expect(await (await call('/api/brand', { auth: a.headers })).json()).toEqual({ brand: { nombre: 'Taller A2' } })
    expect(await (await call('/api/brand', { auth: b.headers })).json()).toEqual({ brand: { nombre: 'Taller B' } })
    expect(await db.select().from(brand).where(eq(brand.ownerId, a.id))).toHaveLength(1)
  })

  it('borrar la usuaria borra sus datos en cascada', async () => {
    const c = await login('c@example.com')
    await putJson('/api/brand', { nombre: 'Taller C' }, c.headers)
    await db.delete(user).where(eq(user.id, c.id))
    expect(await db.select().from(brand).where(eq(brand.ownerId, c.id))).toHaveLength(0)
    expect((await call('/api/brand', { auth: c.headers })).status).toBe(401) // la sesión también desapareció
  })
})

describe('validación de entradas (zod)', () => {
  it('rechaza cuerpo inválido, campos extra, JSON roto y otro content-type', async () => {
    const u = await login('zod@example.com')
    expect((await putJson('/api/brand', { nombre: '' }, u.headers)).status).toBe(400)
    expect((await putJson('/api/brand', { nombre: 'X', admin: true }, u.headers)).status).toBe(400)
    expect((await putJson('/api/brand', { nombre: 'x'.repeat(81) }, u.headers)).status).toBe(400)
    const broken = await call('/api/brand', { method: 'PUT', body: '{', headers: { 'content-type': 'application/json' }, auth: u.headers })
    expect(broken.status).toBe(400)
    const text = await call('/api/brand', { method: 'PUT', body: 'nombre=X', headers: { 'content-type': 'text/plain' }, auth: u.headers })
    expect(text.status).toBe(415)
    const big = await putJson('/api/brand', { nombre: 'x'.repeat(300 * 1024) }, u.headers)
    expect(big.status).toBe(413)
  })
})

describe('rate limit', () => {
  it('cuenta por usuaria y bucket, y devuelve 429 con retry-after', async () => {
    const u = await login('rl@example.com')
    const other = await login('rl2@example.com')
    const now = new Date('2026-12-05T10:00:30Z')
    for (let i = 0; i < LIMITS.import.max; i++) await consume(db, u.id, 'import', now)
    const err = await consume(db, u.id, 'import', now).catch((e: unknown) => e)
    expect(err).toMatchObject({ status: 429, headers: { 'retry-after': '3570' } })
    await expect(consume(db, other.id, 'import', now)).resolves.toBeUndefined() // otra usuaria no se ve afectada
    await expect(consume(db, u.id, 'ai', now)).resolves.toBeUndefined() // otro bucket tampoco
    await expect(consume(db, u.id, 'import', new Date('2026-12-05T11:00:01Z'))).resolves.toBeUndefined() // ventana nueva
  })
})

describe('/api/health/ai', () => {
  const bearer = (t = AI_ENV.HEALTH_TOKEN) => ({ headers: { authorization: `Bearer ${t}` } })

  it('exige el token', async () => {
    expect((await call('/api/health/ai')).status).toBe(401)
    expect((await call('/api/health/ai', bearer('otro'))).status).toBe(401)
  })

  it('comprueba modelos y cada key sin devolver las keys', async () => {
    fakeGenai = (key) => ({
      models: {
        get: async () => ({}),
        countTokens: async () => {
          if (key === 'k1') throw Object.assign(new Error('API key not valid'), { status: 400 })
          return {}
        },
      },
    })
    const r = await call('/api/health/ai', bearer())
    const body = await r.json()
    expect(r.status).toBe(200)
    expect(body.keys).toEqual([{ index: 1, ok: false, status: 400 }, { index: 2, ok: true }])
    expect(JSON.stringify(body)).not.toMatch(/k1|k2|API key/)
  })

  it('503 si un modelo ya no existe', async () => {
    fakeGenai = () => ({
      models: {
        get: async ({ model }) => {
          if (model === 'modelo-pro') throw Object.assign(new Error('not found'), { status: 404 })
          return {}
        },
        countTokens: async () => ({}),
      },
    })
    const r = await call('/api/health/ai', bearer())
    expect(r.status).toBe(503)
    expect((await r.json()).models).toContainEqual({ role: 'pro', model: 'modelo-pro', ok: false, status: 404 })
  })

  it('503 sin detalles si falta la configuración de IA', async () => {
    const bare = createApp({ db: () => db, auth: () => auth, aiEnv: () => aiEnv({}) })
    const r = await bare(new Request(`${BASE}/api/health/ai`))
    expect(r.status).toBe(503)
    expect(await r.json()).toEqual({ ok: false, error: 'ai_not_configured' })
  })
})

describe('variables de entorno', () => {
  it('lee GEMINI_API_KEY_1..N en orden y nunca muestra valores en los errores', () => {
    const env = aiEnv({ GEMINI_MODEL_FAST: 'f', GEMINI_MODEL_PRO: 'p', HEALTH_TOKEN: 'h'.repeat(24), GEMINI_API_KEY_10: 'c', GEMINI_API_KEY_2: 'b', GEMINI_API_KEY_1: 'a' })
    expect(env.keys).toEqual(['a', 'b', 'c'])
    expect(() => authEnv({ BETTER_AUTH_SECRET: 'corto-y-secreto', BETTER_AUTH_URL: 'x' })).toThrow(/BETTER_AUTH_SECRET.*BETTER_AUTH_URL/)
    try {
      authEnv({ BETTER_AUTH_SECRET: 'corto-y-secreto' })
    } catch (e) {
      expect(String(e)).not.toContain('corto-y-secreto')
    }
  })
})
