// Better Auth: solo Google (sin correo/contraseña ni enlace mágico por ahora). Sesión en cookie httpOnly
// del mismo dominio. Las tablas viven en la misma BD (adaptador Drizzle).
import { betterAuth, type BetterAuthPlugin } from 'better-auth'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import type { Db } from './db/client.ts'
import { schema } from './db/schema.ts'
import type { AuthEnv } from './env.ts'

export function createAuth(db: Db, env: AuthEnv, plugins: BetterAuthPlugin[] = []) {
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: { enabled: false },
    socialProviders: {
      google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET, prompt: 'select_account' },
    },
    plugins,
  })
}

export type Auth = ReturnType<typeof createAuth>
