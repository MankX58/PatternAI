// Análisis de una foto o boceto de la prenda con Gemini (3d). Este esquema es a la vez el JSON Schema que recibe
// Gemini (`ANALISIS_JSON_SCHEMA`) y la validación de lo que devuelve: los textos y las listas largas se recortan
// (no se rechaza todo por un texto de más) y lo que no está en las listas cerradas no pasa.
import { z } from 'zod'
import { CATALOGO_IA } from '../catalogo-ia.gen.ts'
import { OPCIONES } from '../../src/planos/vestido-bano.ts'

const TIPOS = [...new Set(CATALOGO_IA.map((p) => p.tipo))] as [string, ...string[]]
const SLUGS = ['ninguno', ...CATALOGO_IA.map((p) => p.slug)] as [string, ...string[]]

const texto = (max: number, describe: string) =>
  z
    .string()
    .describe(`${describe} (máx. ${max} caracteres)`)
    .transform((s) => s.replace(/\s+/g, ' ').trim().slice(0, max))
const lista = <T extends z.ZodType>(item: T, max: number, describe: string) =>
  z
    .array(item)
    .describe(`${describe} (máx. ${max})`)
    .transform((a) => a.slice(0, max))
const milesima = z.number().min(0).max(1000)

export const analisisIa = z.object({
  tipo: z.enum(TIPOS).describe('Tipo de prenda'),
  preset: z.enum(SLUGS).describe('Diseño del catálogo más parecido, o "ninguno"'),
  opciones: z
    .object({
      escote: z.enum(OPCIONES.escote).optional(),
      tirante: z.enum(OPCIONES.tirante).optional(),
      espalda: z.enum(OPCIONES.espalda).optional(),
      pierna: z.enum(OPCIONES.pierna).optional(),
    })
    .describe('Solo si el diseño es vestido-bano-enterizo: las opciones que se ven en la imagen'),
  descripcion: texto(600, 'Descripción técnica de la prenda en español de Colombia, para una ficha técnica'),
  specs: lista(
    z.object({
      label: texto(40, 'Zona o detalle (escote, tirante, costado…)'),
      text: texto(300, 'Cómo se confecciona o se ve ese detalle'),
      punto: z.array(milesima).length(2).optional().describe('Dónde está el detalle en la imagen: [y, x] de 0 a 1000'),
    }),
    10,
    'Especificaciones de confección por zona',
  ),
  lupas: lista(
    z.object({
      box_2d: z.array(milesima).length(4).describe('Zona del detalle: [ymin, xmin, ymax, xmax] de 0 a 1000'),
      texto: texto(140, 'Qué muestra la vista ampliada'),
    }),
    3,
    'Detalles que vale la pena ampliar',
  ),
  nombresColores: lista(texto(40, 'Nombre comercial del color'), 3, 'Un nombre por cada color HEX dado, en el mismo orden'),
})

export type AnalisisIa = z.output<typeof analisisIa>

/** Lo que recibe la app: el análisis con el preset en null si no hay, y los colores con su HEX (sacado sin IA) y su nombre. */
export type AnalisisFoto = Omit<AnalisisIa, 'preset' | 'nombresColores'> & { preset: string | null; colores: { hex: string; nombre: string }[] }

export const HEX = /^#[0-9a-f]{6}$/

/** JSON Schema para `responseJsonSchema` (sin `$schema` ni `additionalProperties`, que Gemini no necesita). */
export const ANALISIS_JSON_SCHEMA = JSON.parse(
  JSON.stringify(z.toJSONSchema(analisisIa, { io: 'input' }), (k, v: unknown) => (k === '$schema' || k === 'additionalProperties' ? undefined : v)),
) as Record<string, unknown>
