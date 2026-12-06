// Plantilla de ficha por tipo de prenda (2g): lo que una ficha de ese tipo trae de base.
// Los datos viven en catalog/plantillas/<id>.json (versionados, no en código) y los revisa la modista en la Fase 3.
import { z } from 'zod'

const texto = (max: number) => z.string().min(1).max(max)

export const MAQUINAS = ['plana', 'fileteadora', 'recubridora', 'collarin', 'zigzag', 'presilladora', 'ojaladora', 'botonadora', 'manual', 'plancha'] as const

export const plantilla = z
  .object({
    id: texto(40),
    nombre: texto(60),
    /** Tipos del catálogo (catalog/es.ts → TIPOS) que usan esta plantilla. */
    tipos: z.array(texto(40)).min(1),
    version: z.number().int().min(1),
    /** false hasta que la modista la revise. */
    revisado: z.boolean(),
    /** Puntos de medida de la prenda terminada; la tolerancia es ± cm. */
    puntosMedida: z.array(z.object({ codigo: texto(4), nombre: texto(60), comoMedir: texto(200), tolerancia: z.number().min(0).max(5) }).strict()).min(1),
    /** Especificaciones base: mismos límites que FichaDoc.specs (van al cuadro de texto del plano). */
    specs: z.array(z.object({ label: texto(40), text: texto(300) }).strict()).min(1).max(12),
    operaciones: z.array(z.object({ operacion: texto(120), maquina: z.enum(MAQUINAS) }).strict()).min(1),
    /** Avíos por prenda; cantidad null = depende del molde o del diseño. */
    avios: z.array(z.object({ nombre: texto(60), cantidad: z.number().positive().nullable(), unidad: z.enum(['un', 'm', 'cm']), nota: z.string().max(160).optional() }).strict()),
    /** Consumo base de referencia en la talla M; la 2h lo calcula desde el molde. */
    consumo: z.array(z.object({ material: texto(60), anchoCm: z.number().int().min(50).max(300), metros: z.number().positive().max(10), nota: z.string().max(160).optional() }).strict()).min(1),
  })
  .strict()

export type Plantilla = z.infer<typeof plantilla>
