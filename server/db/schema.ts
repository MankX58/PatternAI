// Esquema de Postgres (Neon). Tablas de Better Auth (user, session, account, verification) según su
// esquema base, y tablas del producto. Toda tabla con owner_id cae en cascada al borrar la usuaria.
import { relations } from 'drizzle-orm'
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

const createdAt = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull()

// ---------- Better Auth ----------

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (t) => [index('session_user_id_idx').on(t.userId)],
)

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('account_user_id_idx').on(t.userId)],
)

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
)

export const userRelations = relations(user, ({ many }) => ({ sessions: many(session), accounts: many(account) }))
export const sessionRelations = relations(session, ({ one }) => ({ user: one(user, { fields: [session.userId], references: [user.id] }) }))
export const accountRelations = relations(account, ({ one }) => ({ user: one(user, { fields: [account.userId], references: [user.id] }) }))

// ---------- Producto ----------

const owner = () =>
  text('owner_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' })

/** Marca de la usuaria: nombre que firma las fichas (autor de docProps y comentarios en el export). */
export const brand = pgTable(
  'brand',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: owner(),
    nombre: text('nombre').notNull(),
    /** Responsable, colección, tallas y colores usuales (shared/schemas/marca.ts); null = aún no los dio. */
    datos: jsonb('datos'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('brand_owner_idx').on(t.ownerId)], // una marca por usuaria
)

/** Plantilla de ficha: owner_id null = integrada (Formato Taller); con owner_id = importada por la usuaria. */
export const sheetTemplate = pgTable(
  'sheet_template',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id').references(() => user.id, { onDelete: 'cascade' }),
    nombre: text('nombre').notNull(),
    origen: text('origen', { enum: ['builtin', 'import'] }).notNull(),
    sections: jsonb('sections').notNull(),
    xlsxBlob: text('xlsx_blob'),
    mapping: jsonb('mapping'),
    createdAt: createdAt(),
  },
  (t) => [index('sheet_template_owner_idx').on(t.ownerId)],
)

/** La ficha. `rev` crece en cada guardado; el historial vive en sheet_version. */
export const sheet = pgTable(
  'sheet',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: owner(),
    templateId: uuid('template_id').references(() => sheetTemplate.id, { onDelete: 'set null' }),
    schemaVersion: integer('schema_version').notNull().default(1),
    doc: jsonb('doc').notNull(),
    status: text('status', { enum: ['borrador', 'revision', 'aprobada'] })
      .notNull()
      .default('borrador'),
    rev: integer('rev').notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('sheet_owner_idx').on(t.ownerId)],
)

export const sheetVersion = pgTable(
  'sheet_version',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sheetId: uuid('sheet_id')
      .notNull()
      .references(() => sheet.id, { onDelete: 'cascade' }),
    rev: integer('rev').notNull(),
    doc: jsonb('doc').notNull(),
    autor: text('autor'),
    nota: text('nota'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('sheet_version_sheet_rev_idx').on(t.sheetId, t.rev)],
)

/** Imágenes de la ficha (plano, paletas), en base64 mientras no haya Blob. Ya validadas por magic bytes. */
export const sheetImage = pgTable(
  'sheet_image',
  {
    sheetId: uuid('sheet_id')
      .notNull()
      .references(() => sheet.id, { onDelete: 'cascade' }),
    slot: text('slot').notNull(),
    ownerId: owner(),
    mime: text('mime', { enum: ['image/png', 'image/jpeg'] }).notNull(),
    data: text('data').notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.sheetId, t.slot] })],
)

/** Clientas (4c): medidas en mm con su historial de tomas (shared/schemas/clienta.ts). Datos personales. */
export const clienta = pgTable(
  'clienta',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: owner(),
    nombre: text('nombre').notNull(),
    notas: text('notas').notNull().default(''),
    tomas: jsonb('tomas').notNull().default([]),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('clienta_owner_idx').on(t.ownerId)],
)

/** Favoritos del catálogo (reemplaza el localStorage del prototipo). preset_id = slug del preset. */
export const favorite = pgTable(
  'favorite',
  {
    ownerId: owner(),
    presetId: text('preset_id').notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.presetId] })],
)

/** Rate limit por usuaria y bucket, en ventanas fijas (ver server/rate-limit.ts). */
export const rateLimit = pgTable(
  'rate_limit',
  {
    ownerId: owner(),
    bucket: text('bucket').notNull(),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
    count: integer('count').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.bucket, t.windowStart] })],
)

export const schema = { user, session, account, verification, brand, sheetTemplate, sheet, sheetVersion, sheetImage, clienta, favorite, rateLimit }
