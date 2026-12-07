// Datos fijos de la marca: se piden una vez y prellenan cada ficha nueva (2h).
import { z } from 'zod'
import { misCostos } from './costos.ts'
import { medidasMm } from './clienta.ts'

/** Tabla de tallas de la marca (4c): cada talla con sus medidas; el molde la usa en vez de las de muestra. */
export const tablaTallas = z
  .object({
    linea: z.enum(['dama', 'caballero']),
    tallas: z.array(z.object({ nombre: z.string().trim().min(1).max(12), medidas: medidasMm }).strict()).max(12),
  })
  .strict()
export type TablaTallas = z.infer<typeof tablaTallas>

export const marca = z
  .object({
    /** Vacío si la usuaria saltó ese paso del asistente ("Arma tu taller"): las fichas salen sin marca. */
    nombre: z.string().trim().max(60).default(''),
    responsable: z.string().trim().max(60).default(''),
    coleccion: z.string().trim().max(60).default(''),
    /** Curva de tallas usual, en orden. */
    tallas: z.array(z.string().trim().min(1).max(12)).max(7).default(['S', 'M', 'L']),
    /** Colores frecuentes: uno por variante de la ficha. */
    colores: z.array(z.string().trim().min(1).max(40)).max(3).default([]),
    /** Mis costos (3g): nómina, gastos del mes, factores de venta y precios propios. */
    costos: misCostos.optional(),
    tablaTallas: tablaTallas.optional(),
  })
  .strict()

export type Marca = z.infer<typeof marca>
