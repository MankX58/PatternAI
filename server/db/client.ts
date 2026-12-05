// Conexión a Neon con el driver serverless por WebSocket (Pool): soporta transacciones, que Better Auth
// usa para no dejar escrituras a medias. Node 22 trae WebSocket global. Se crea una vez por instancia.
import { Pool } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { schema } from './schema.ts'
import { dbEnv } from '../env.ts'

/** Cualquier base Postgres con el esquema de la app (Neon en producción, PGlite en los tests). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>

let db: Db | undefined

export function getDb(): Db {
  db ??= drizzle({ client: new Pool({ connectionString: dbEnv().DATABASE_URL }), schema }) as unknown as Db
  return db
}
