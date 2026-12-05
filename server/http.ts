// Utilidades HTTP comunes: errores tipados, JSON con límite de tamaño validado con zod y sesión.
import { z } from 'zod'
import type { Auth } from './auth.ts'

export class HttpError extends Error {
  readonly status: number
  readonly code: string
  readonly headers: Record<string, string>
  constructor(status: number, code: string, message: string, headers: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.headers = headers
  }
}

export const json = (data: unknown, init: ResponseInit = {}) =>
  Response.json(data, { ...init, headers: { 'cache-control': 'no-store', ...init.headers } })

export function errorResponse(e: unknown): Response {
  if (e instanceof HttpError) return json({ error: e.code, message: e.message }, { status: e.status, headers: e.headers })
  console.error(e)
  return json({ error: 'internal', message: 'Error interno.' }, { status: 500 })
}

const MAX_JSON_BYTES = 256 * 1024

/** Lee el cuerpo como JSON (≤ 256 KB) y lo valida con el esquema. Nunca confía en el cliente. */
export async function parseJson<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  if (!(req.headers.get('content-type') ?? '').includes('application/json')) {
    throw new HttpError(415, 'unsupported_media_type', 'Se esperaba application/json.')
  }
  const declared = Number(req.headers.get('content-length') ?? 0)
  if (declared > MAX_JSON_BYTES) throw new HttpError(413, 'too_large', 'El cuerpo es demasiado grande.')
  const text = await req.text()
  if (new TextEncoder().encode(text).length > MAX_JSON_BYTES) throw new HttpError(413, 'too_large', 'El cuerpo es demasiado grande.')
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new HttpError(400, 'invalid_json', 'El cuerpo no es JSON válido.')
  }
  const r = schema.safeParse(body)
  if (!r.success) throw new HttpError(400, 'invalid_body', z.prettifyError(r.error))
  return r.data
}

export interface SessionUser {
  id: string
  email: string
}

/** Usuaria de la sesión o 401. Todo endpoint con datos filtra por este id (owner_id). */
export async function requireUser(auth: Auth, req: Request): Promise<SessionUser> {
  const session = await auth.api.getSession({ headers: req.headers })
  if (!session) throw new HttpError(401, 'unauthorized', 'Inicia sesión para continuar.')
  return { id: session.user.id, email: session.user.email }
}
