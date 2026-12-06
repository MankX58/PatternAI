// Clientas (4c): nombre, notas y sus medidas en mm con la fecha de cada toma (historial). Datos personales:
// solo en la BD de la usuaria (owner_id), nunca a Gemini; entran en el export y el borrado de "Mis datos".
import { z } from 'zod'
import { MEDIDAS } from '../../catalog/es.ts'

export const CLAVES_MEDIDA = Object.keys(MEDIDAS) as [string, ...string[]]

/** Medidas en mm (de 1 a 300 cm), con las claves de FreeSewing. */
export const medidasMm = z.partialRecord(z.enum(CLAVES_MEDIDA), z.number().int().min(10).max(3000))

export const toma = z.object({ fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), medidas: medidasMm }).strict()

export const clienta = z
  .object({
    nombre: z.string().trim().min(1).max(80),
    notas: z.string().max(500).default(''),
    /** Tomas de medidas, la más reciente al final. */
    tomas: z.array(toma).max(30).default([]),
  })
  .strict()

export type Clienta = z.infer<typeof clienta>
export type ClientaGuardada = Clienta & { id: string; editada: string }

/** Las medidas de la última toma (o ninguna), en mm. */
export const ultimas = (c: Pick<Clienta, 'tomas'>): Record<string, number> =>
  Object.fromEntries(Object.entries(c.tomas.at(-1)?.medidas ?? {}).filter((e): e is [string, number] => typeof e[1] === 'number'))

/** Agrega la toma de hoy (si ya hay una de hoy, la reemplaza) y guarda las 30 más recientes. */
export const conToma = (tomas: Clienta['tomas'], medidas: Record<string, number>, hoy: string): Clienta['tomas'] =>
  [...tomas.filter((x) => x.fecha !== hoy), { fecha: hoy, medidas }].slice(-30)
