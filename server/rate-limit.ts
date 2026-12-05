// Rate limit por usuaria y bucket en Postgres, con un upsert atómico por ventana.
// ponytail: ventana fija (permite hasta 2×max justo en el cambio de ventana); pasar a ventana
// deslizante o a Redis si eso se vuelve un problema real.
import { sql } from 'drizzle-orm'
import type { Db } from './db/client.ts'
import { rateLimit } from './db/schema.ts'
import { HttpError } from './http.ts'

export interface Limit {
  max: number
  windowSec: number
}

/** Límites por bucket (PLAN §5: IA 30 req/10 min, importación 10/h). */
export const LIMITS = {
  write: { max: 120, windowSec: 60 },
  ai: { max: 30, windowSec: 600 },
  import: { max: 10, windowSec: 3600 },
} satisfies Record<string, Limit>

export async function consume(db: Db, ownerId: string, bucket: keyof typeof LIMITS, now = new Date()): Promise<void> {
  const { max, windowSec } = LIMITS[bucket]
  const windowMs = windowSec * 1000
  const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs)
  const [row] = await db
    .insert(rateLimit)
    .values({ ownerId, bucket, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimit.ownerId, rateLimit.bucket, rateLimit.windowStart],
      set: { count: sql`${rateLimit.count} + 1` },
    })
    .returning({ count: rateLimit.count })
  if ((row?.count ?? 0) > max) {
    const retry = Math.ceil((windowStart.getTime() + windowMs - now.getTime()) / 1000)
    throw new HttpError(429, 'rate_limited', 'Demasiadas solicitudes. Intenta de nuevo en un momento.', {
      'retry-after': String(retry),
    })
  }
}
