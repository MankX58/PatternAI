// Variables de entorno del servidor. Se leen y validan por grupo y bajo demanda (nunca en el arranque):
// /api/health funciona aunque falte la config de IA, y la IA no bloquea el login.
// Ninguna de estas variables lleva prefijo VITE_: no deben llegar al bundle del navegador.
import { z } from 'zod'

const nonEmpty = z.string().trim().min(1)

const dbSchema = z.object({ DATABASE_URL: nonEmpty })
const authSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET debe tener al menos 32 caracteres'),
  BETTER_AUTH_URL: z.url(),
  GOOGLE_CLIENT_ID: nonEmpty,
  GOOGLE_CLIENT_SECRET: nonEmpty,
})
const aiSchema = z.object({
  GEMINI_MODEL_FAST: nonEmpty,
  GEMINI_MODEL_PRO: nonEmpty,
  HEALTH_TOKEN: z.string().min(24, 'HEALTH_TOKEN debe tener al menos 24 caracteres'),
})

export type DbEnv = z.infer<typeof dbSchema>
export type AuthEnv = z.infer<typeof authSchema>
export type AiEnv = z.infer<typeof aiSchema> & { keys: string[] }

type Source = Record<string, string | undefined>

function parse<T>(schema: z.ZodType<T>, source: Source, group: string): T {
  const r = schema.safeParse(source)
  if (!r.success) {
    // Solo los nombres de las variables, nunca sus valores.
    const vars = [...new Set(r.error.issues.map((i) => String(i.path[0])))].join(', ')
    throw new Error(`Configuración incompleta (${group}): ${vars}`)
  }
  return r.data
}

export const dbEnv = (s: Source = process.env) => parse(dbSchema, s, 'base de datos')
export const authEnv = (s: Source = process.env) => parse(authSchema, s, 'auth')

/** Config de IA: modelos por env y keys GEMINI_API_KEY_1..N (en orden; se aceptan huecos). */
export function aiEnv(s: Source = process.env): AiEnv {
  const base = parse(aiSchema, s, 'IA')
  const keys = Object.keys(s)
    .map((k) => /^GEMINI_API_KEY_(\d+)$/.exec(k))
    .filter((m): m is RegExpExecArray => m !== null)
    .sort((a, b) => Number(a[1]) - Number(b[1]))
    .map((m) => (s[m[0]] ?? '').trim())
    .filter(Boolean)
  if (!keys.length) throw new Error('Configuración incompleta (IA): GEMINI_API_KEY_1')
  return { ...base, keys }
}
