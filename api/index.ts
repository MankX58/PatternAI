// Única función de Vercel: todas las rutas /api/* llegan aquí (rewrite en vercel.json).
// Nada se conecta ni se valida al cargar el módulo: BD, auth e IA se crean en la primera petición que las usa.
import { createApp } from '../server/app.ts'
import { createAuth, type Auth } from '../server/auth.ts'
import { getDb } from '../server/db/client.ts'
import { aiEnv, authEnv } from '../server/env.ts'

let auth: Auth | undefined

export default {
  fetch: createApp({
    db: getDb,
    auth: () => (auth ??= createAuth(getDb(), authEnv())),
    aiEnv,
  }),
}
