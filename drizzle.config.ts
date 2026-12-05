// drizzle-kit: `npm run db:generate` crea la migración SQL desde server/db/schema.ts (sin conexión);
// `npm run db:migrate` la aplica en la BD de DATABASE_URL (leída de .env.local, nunca versionada).
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
})
