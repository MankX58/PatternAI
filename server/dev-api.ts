// API local para `vite dev` y `vite preview` (E2E). NUNCA se importa desde api/index.ts (hay test que lo comprueba).
// - Con DATABASE_URL en .env.local usa Neon; si no, PGlite en .pglite/ (o en memoria con NODE_ENV=test).
// - Solo con NODE_ENV=test: plugin testUtils de Better Auth y POST /api/test/session (sesión sembrada para E2E).
import type { IncomingMessage, ServerResponse } from 'node:http'
import { randomBytes } from 'node:crypto'
import { loadEnv, type Plugin } from 'vite'
import type { TestHelpers } from 'better-auth/plugins'
import { createApp } from './app.ts'
import { createAuth, type Auth } from './auth.ts'
import type { Db } from './db/client.ts'
import { aiEnv, authEnv, type AuthEnv } from './env.ts'
import { json } from './http.ts'

type Handler = (req: Request) => Promise<Response>

async function localDb(test: boolean): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite')
  const { drizzle } = await import('drizzle-orm/pglite')
  const { migrate } = await import('drizzle-orm/pglite/migrator')
  const { schema } = await import('./db/schema.ts')
  const client = new PGlite(test ? undefined : '.pglite')
  await migrate(drizzle({ client }), { migrationsFolder: 'drizzle' })
  return drizzle({ client, schema }) as unknown as Db
}

async function build(origin: string, mode: string): Promise<Handler> {
  const test = process.env.NODE_ENV === 'test'
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  if (!test) for (const [k, v] of Object.entries(env)) process.env[k] ??= v

  let db: Db
  if (!test && env.DATABASE_URL) db = (await import('./db/client.ts')).getDb()
  else db = await localDb(test)

  const fallback: AuthEnv = { BETTER_AUTH_SECRET: randomBytes(32).toString('hex'), BETTER_AUTH_URL: origin, GOOGLE_CLIENT_ID: 'local', GOOGLE_CLIENT_SECRET: 'local' }
  let authConfig = fallback
  if (!test) {
    try {
      authConfig = authEnv(env)
    } catch {
      console.warn('[api local] Sin variables de Better Auth/Google en .env.local: el login con Google no funcionará.')
    }
  }

  let auth: Auth
  let helpers: TestHelpers | undefined
  if (test) {
    const { testUtils } = await import('better-auth/plugins')
    auth = createAuth(db, authConfig, [testUtils()])
    helpers = ((await auth.$context) as unknown as { test: TestHelpers }).test
  } else auth = createAuth(db, authConfig)

  const app = createApp({ db: () => db, auth: () => auth, aiEnv: () => aiEnv(env) })
  return async (req) => {
    if (helpers && process.env.NODE_ENV === 'test' && new URL(req.url).pathname === '/api/test/session' && req.method === 'POST') {
      const { email } = (await req.json()) as { email: string }
      const u = helpers.createUser({ email, name: 'Taller de prueba' })
      await helpers.saveUser(u)
      return json({ cookies: await helpers.getCookies({ userId: u.id, domain: new URL(origin).hostname }) })
    }
    return app(req)
  }
}

function toRequest(req: IncomingMessage, url: string): Request {
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v)
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
  return new Request(url, {
    method: req.method,
    headers,
    body: hasBody ? (ReadableStreamFrom(req) as unknown as BodyInit) : undefined,
    duplex: 'half',
  } as RequestInit)
}

function ReadableStreamFrom(req: IncomingMessage): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(c) {
      req.on('data', (chunk: Buffer) => c.enqueue(new Uint8Array(chunk)))
      req.on('end', () => c.close())
      req.on('error', (e) => c.error(e))
    },
  })
}

export function devApi(): Plugin {
  let mode = 'development'
  let handler: Promise<Handler> | undefined
  const middleware = async (req: IncomingMessage, res: ServerResponse, next: (e?: unknown) => void) => {
    const path = req.url ?? ''
    if (path !== '/api' && !path.startsWith('/api/') && !path.startsWith('/api?')) return next()
    try {
      const origin = `http://${req.headers.host ?? 'localhost'}`
      handler ??= build(origin, mode)
      const response = await (await handler)(toRequest(req, origin + path))
      res.statusCode = response.status
      response.headers.forEach((v, k) => {
        if (k !== 'set-cookie') res.setHeader(k, v)
      })
      const cookies = response.headers.getSetCookie()
      if (cookies.length) res.setHeader('set-cookie', cookies)
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch (e) {
      next(e)
    }
  }
  return {
    name: 'confeccia-api-local',
    configResolved(c) {
      mode = c.mode
    },
    configureServer(s) {
      s.middlewares.use(middleware)
    },
    configurePreviewServer(s) {
      s.middlewares.use(middleware)
    },
  }
}
