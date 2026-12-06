// Salud de la IA: comprueba que los modelos configurados existen y que cada key responde.
// Corre solo en GET /api/health/ai (protegido) y en CI, nunca en el arranque de una función.
// countTokens no genera contenido: valida la key sin gastar cuota de generación.
// La respuesta no incluye keys ni mensajes del proveedor (podrían repetir datos sensibles).
import { GoogleGenAI, type GenerateContentParameters } from '@google/genai'
import type { AiEnv } from './env.ts'

export interface GenAiLike {
  models: {
    get(p: { model: string }): Promise<unknown>
    countTokens(p: { model: string; contents: string }): Promise<unknown>
    /** Solo lo que usa /api/ai/foto (3d). */
    generateContent(p: GenerateContentParameters): Promise<{ text?: string }>
  }
}

export interface AiHealth {
  ok: boolean
  models: { role: 'fast' | 'pro'; model: string; ok: boolean; status?: number }[]
  keys: { index: number; ok: boolean; status?: number }[]
}

export const statusOf = (e: unknown) => (typeof e === 'object' && e && 'status' in e && typeof e.status === 'number' ? e.status : 0)

export async function checkAi(env: AiEnv, client: (apiKey: string) => GenAiLike = (apiKey) => new GoogleGenAI({ apiKey })): Promise<AiHealth> {
  const clients = env.keys.map(client)
  const keys = await Promise.all(
    clients.map(async (c, i) => {
      try {
        await c.models.countTokens({ model: env.GEMINI_MODEL_FAST, contents: 'ok' })
        return { index: i + 1, ok: true }
      } catch (e) {
        return { index: i + 1, ok: false, status: statusOf(e) }
      }
    }),
  )
  // Los modelos se consultan con la primera key que funcione (o la primera, si ninguna).
  const probe = clients[keys.findIndex((k) => k.ok)] ?? clients[0]
  const models = await Promise.all(
    (
      [
        ['fast', env.GEMINI_MODEL_FAST],
        ['pro', env.GEMINI_MODEL_PRO],
      ] as const
    ).map(async ([role, model]) => {
      try {
        await probe?.models.get({ model })
        return { role, model, ok: true }
      } catch (e) {
        return { role, model, ok: false, status: statusOf(e) }
      }
    }),
  )
  return { ok: models.every((m) => m.ok) && keys.some((k) => k.ok), models, keys }
}
