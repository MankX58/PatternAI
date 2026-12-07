// Plantilla de ficha por tipo de prenda (2g): lo que una ficha de ese tipo trae de base.
// Los datos viven en catalog/plantillas/<id>.json (versionados, no en código) y los revisa la modista en la Fase 3.
import { z } from 'zod'
import { CONFIANZAS, PUNTADAS, fuente } from './costos.ts'

const texto = (max: number) => z.string().min(1).max(max)

export const MAQUINAS = ['plana', 'fileteadora', 'recubridora', 'collarin', 'zigzag', 'presilladora', 'ojaladora', 'botonadora', 'manual', 'plancha'] as const

export const puntoMedida = z.object({ codigo: texto(4), nombre: texto(60), comoMedir: texto(200), tolerancia: z.number().min(0).max(5) }).strict()
/** Puntadas que puede hacer cada máquina de costura; las demás no cosen con hilo (3f). La primera es la de costumbre. */
export const PUNTADAS_MAQUINA: Partial<Record<(typeof MAQUINAS)[number], readonly (typeof PUNTADAS)[number][]>> = {
  plana: ['301'],
  zigzag: ['304'],
  fileteadora: ['514', '504', '516'],
  recubridora: ['406'],
  collarin: ['602', '605'],
}
/** Id de un precio de catalog/costos/<ciudad>.json; null = no hay precio con fuente: lo pone la marca (3f). */
const precio = z.string().regex(/^[a-z0-9-]{2,40}$/).nullable().optional()

export const operacion = z
  .object({
    operacion: texto(120),
    maquina: z.enum(MAQUINAS),
    puntada: z.enum(PUNTADAS).optional(),
    /** Minutos estándar (SAM) de la operación para una prenda. */
    minutos: z.number().min(0).max(240).optional(),
    /** Largo de costura por prenda en talla M, en cm (estimado; el molde lo afina). Base del consumo de hilo. */
    largoCm: z.number().int().min(1).max(3000).optional(),
  })
  .strict()
export const avio = z
  .object({
    nombre: texto(60),
    cantidad: z.number().positive().nullable(),
    unidad: z.enum(['un', 'm', 'cm']),
    nota: z.string().max(160).optional(),
    precio,
    /** Elásticos y cintas (3g): sin cantidad fija, se miden por el largo de esta operación × la tensión. */
    largoDe: texto(120).optional(),
    tension: z.number().min(0.5).max(1).optional(),
  })
  .strict()
/** Estampado, bordado y otros procesos que se mandan afuera (3g). */
export const procesoExterno = z.object({ nombre: texto(60), cantidad: z.number().positive().max(20), precio }).strict()
export const consumo = z.object({ material: texto(60), anchoCm: z.number().int().min(50).max(300), metros: z.number().positive().max(10), nota: z.string().max(160).optional(), precio }).strict()

export const plantilla = z
  .object({
    id: texto(40),
    nombre: texto(60),
    /** Prefijo del número de ficha (3e): VB-001, VB-002… Único por plantilla (hay test). */
    prefijo: z.string().regex(/^[A-Z]{2,3}$/),
    /** Tipos del catálogo (catalog/es.ts → TIPOS) que usan esta plantilla. */
    tipos: z.array(texto(40)).min(1),
    /** Línea de la ficha ("Beachwear"); se completa con el público: "Beachwear - Femenino". */
    linea: texto(40).optional(),
    version: z.number().int().min(1),
    /** false hasta que la modista la revise. */
    revisado: z.boolean(),
    /** Puntos de medida de la prenda terminada; la tolerancia es ± cm. */
    puntosMedida: z.array(puntoMedida).min(1),
    /** Especificaciones base: mismos límites que FichaDoc.specs (van al cuadro de texto del plano). */
    specs: z.array(z.object({ label: texto(40), text: texto(300) }).strict()).min(1).max(12),
    operaciones: z.array(operacion).min(1),
    /** De dónde salen los minutos: rango publicado para la prenda (la suma de las operaciones cae dentro). null = lo pone la marca. */
    tiempos: z
      .object({ minimo: z.number().positive(), maximo: z.number().positive(), confianza: z.enum(CONFIANZAS), fuentes: z.array(fuente).min(1).max(4), nota: texto(300) })
      .strict()
      .nullable(),
    /** Avíos por prenda; cantidad null = depende del molde o del diseño. */
    avios: z.array(avio),
    /** Consumo base de referencia en la talla M; la 2h lo calcula desde el molde. */
    consumo: z.array(consumo).min(1),
  })
  .strict()

export type Plantilla = z.infer<typeof plantilla>
