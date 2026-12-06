// Tabla de precios y parámetros de costeo de una ciudad (3f). Datos en catalog/costos/<id>.json, versionados y con fuente:
// la app nunca le pide precios ni minutos a la IA. Lo que no tiene fuente va con `mediana: null` ("falta precio")
// y lo pone la marca en "Mis costos" (3g).
import { z } from 'zod'

const texto = (max: number) => z.string().min(1).max(max)
const fecha = z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/)

export const fuente = z.object({ url: z.url(), sitio: texto(80), fecha }).strict()
export const CONFIANZAS = ['alta', 'media', 'baja'] as const
const confianza = z.enum(CONFIANZAS)
const pesos = z.number().int().min(0).max(100_000_000)

/** Tipos de puntada ISO 4915 que usan las máquinas de las plantillas. */
export const PUNTADAS = ['301', '304', '401', '406', '504', '514', '516', '602', '605'] as const
export type Puntada = (typeof PUNTADAS)[number]

export const CATEGORIAS = ['tela', 'hilo', 'avio', 'empaque', 'proceso', 'maquina'] as const
export const UNIDADES = ['m', 'u', 'par', 'cono', '100g'] as const

export const itemPrecio = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{2,40}$/),
    nombre: texto(80),
    categoria: z.enum(CATEGORIAS),
    /** Unidad del precio: por metro, unidad, par, cono o 100 g. */
    unidad: z.enum(UNIDADES),
    /** Precio de referencia (mediana de las fuentes, o el tramo de 6–15 m en tienda). null = falta precio. */
    mediana: pesos.nullable(),
    min: pesos.optional(),
    max: pesos.optional(),
    /** Telas: ancho útil en cm. */
    anchoCm: z.number().int().min(50).max(300).optional(),
    /** Hilos: metros que trae la unidad (cono de 5.000 yd = 4.572 m). */
    metrosPorUnidad: z.number().positive().max(100_000).optional(),
    /** Máquinas: años de vida útil para la depreciación. */
    vidaUtilAnios: z.number().int().min(1).max(30).optional(),
    proveedor: texto(120).optional(),
    nota: z.string().max(300).optional(),
    confianza,
    fuentes: z.array(fuente).max(6),
  })
  .strict()
  .refine((i) => i.mediana === null || i.fuentes.length > 0, 'Un precio sin fuente debe ir en null')
  .refine((i) => i.categoria !== 'tela' || i.anchoCm !== undefined, 'Las telas llevan ancho')
  .refine((i) => i.categoria !== 'hilo' || i.metrosPorUnidad !== undefined, 'Los hilos llevan metros por unidad')

const valorConFuente = <T extends z.ZodType>(v: T) => z.object({ valor: v, confianza, fuentes: z.array(fuente).min(1).max(4), nota: z.string().max(300).optional() }).strict()

export const tablaCostos = z
  .object({
    id: texto(40),
    ciudad: texto(60),
    moneda: z.literal('COP'),
    consultado: fecha,
    nomina: z
      .object({
        anio: z.number().int(),
        salarioMinimo: valorConFuente(pesos),
        auxilioTransporte: valorConFuente(pesos),
        /** Horas al mes para el valor de la hora (Ley 2101: 210 desde el 15-jul-2026). */
        horasMes: valorConFuente(z.number().int().min(100).max(260)),
        /** Carga del empleador sobre el salario (prestaciones, seguridad social, parafiscales). */
        cargaExonerado: valorConFuente(z.number().min(0).max(2)),
        cargaNoExonerado: valorConFuente(z.number().min(0).max(2)),
      })
      .strict(),
    energiaKwh: valorConFuente(pesos),
    arriendoM2Mes: valorConFuente(pesos),
    hilo: z
      .object({
        /** cm de hilo por cm de costura, a 7 puntadas/cm. */
        factores: z.record(z.enum(PUNTADAS), valorConFuente(z.number().positive().max(60))),
        desperdicio: valorConFuente(z.number().min(0).max(1)),
      })
      .strict(),
    mermaTela: valorConFuente(z.number().min(0).max(0.5)),
    precioVenta: z.object({ mayorista: valorConFuente(z.number().min(1).max(10)), detal: valorConFuente(z.number().min(1).max(10)), iva: valorConFuente(z.number().min(0).max(1)) }).strict(),
    items: z.array(itemPrecio).min(1),
  })
  .strict()

export type TablaCostos = z.infer<typeof tablaCostos>
export type ItemPrecio = z.infer<typeof itemPrecio>
