// Datos fijos de la marca: se piden una vez y prellenan cada ficha nueva (2h).
import { z } from 'zod'
import { misCostos } from './costos.ts'

export const marca = z
  .object({
    nombre: z.string().trim().min(1).max(60),
    responsable: z.string().trim().max(60).default(''),
    coleccion: z.string().trim().max(60).default(''),
    /** Curva de tallas usual, en orden. */
    tallas: z.array(z.string().trim().min(1).max(12)).max(7).default(['S', 'M', 'L']),
    /** Colores frecuentes: uno por variante de la ficha. */
    colores: z.array(z.string().trim().min(1).max(40)).max(3).default([]),
    /** Mis costos (3g): nómina, gastos del mes, factores de venta y precios propios. */
    costos: misCostos.optional(),
  })
  .strict()

export type Marca = z.infer<typeof marca>
