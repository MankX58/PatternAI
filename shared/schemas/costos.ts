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
        /** Cotización ARL por clase de riesgo I–V (valor inicial). Las cargas de arriba ya traen la clase I. */
        arl: valorConFuente(z.array(z.number().min(0).max(0.1)).length(5)),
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
    /** Gastos generales sobre la confección, mientras la marca no ponga sus gastos del mes. */
    gastosGenerales: valorConFuente(z.number().min(0).max(1)),
    precioVenta: z.object({ mayorista: valorConFuente(z.number().min(1).max(10)), detal: valorConFuente(z.number().min(1).max(10)), iva: valorConFuente(z.number().min(0).max(1)) }).strict(),
    items: z.array(itemPrecio).min(1),
  })
  .strict()

export type TablaCostos = z.infer<typeof tablaCostos>
export type ItemPrecio = z.infer<typeof itemPrecio>

// Mis costos (3g): lo que pone la marca una vez (brand.datos.costos). Lo que falte se toma de la tabla de la ciudad.
const pesosONull = pesos.nullable()
export const misCostos = z
  .object({
    /** Exonerado de salud, SENA e ICBF (art. 114-1 ET) o no. */
    empleador: z.enum(['exonerado', 'no-exonerado']).default('no-exonerado'),
    arl: z.number().int().min(1).max(5).default(1),
    /** Nómina propia (minutos × costo del minuto) o taller satélite (precio por prenda en cada ficha). */
    confeccion: z.enum(['nomina', 'satelite']).default('nomina'),
    /** Salario mensual de una operaria; null = salario mínimo de la tabla. */
    salario: pesosONull.default(null),
    operarias: z.number().int().min(1).max(500).default(1),
    eficiencia: z.number().min(0.3).max(1).default(0.8),
    /** Gastos fijos del mes; los tres en null = gastos generales en % sobre la confección. */
    arriendo: pesosONull.default(null),
    servicios: pesosONull.default(null),
    otros: pesosONull.default(null),
    mayorista: z.number().min(1).max(10).default(2),
    detal: z.number().min(1).max(10).default(3),
    /** Precios propios por insumo (id de la tabla), con su proveedor. */
    precios: z
      .record(z.string().regex(/^[a-z0-9-]{2,40}$/), z.object({ valor: pesos, proveedor: z.string().trim().max(80).default('') }).strict())
      .refine((r) => Object.keys(r).length <= 100)
      .default({}),
  })
  .strict()
export type MisCostos = z.infer<typeof misCostos>

/**
 * Foto de los precios y parámetros del día en que se costeó la ficha (3g): el Excel cuadra con lo que vio la
 * usuaria aunque el mercado cambie. Clave de un precio: el id de la tabla, o `avio:<nombre>` / `tela:<material>`
 * / `proceso:<nombre>` para lo que no tiene precio con fuente.
 */
export const ORIGENES_PRECIO = ['tabla', 'marca', 'usuaria'] as const
export const costeo = z
  .object({
    fecha: fecha,
    tabla: texto(40),
    precios: z
      .record(texto(120), z
          .object({
            valor: pesosONull,
            origen: z.enum(ORIGENES_PRECIO),
            proveedor: z.string().max(80).optional(),
            /** Hilos: metros por unidad (cono o 100 g). */
            metros: z.number().positive().max(100_000).optional(),
            /** Máquinas: años de vida útil. */
            vida: z.number().int().min(1).max(30).optional(),
          })
          .strict())
      .refine((r) => Object.keys(r).length <= 120),
    parametros: z
      .object({
        confeccion: z.enum(['nomina', 'satelite']),
        /** Costo de un minuto pagado de operaria (salario con carga ÷ minutos del mes). */
        minuto: z.number().min(0).max(100_000),
        eficiencia: z.number().min(0.3).max(1),
        minutosMes: z.number().int().min(1).max(1_000_000),
        operarias: z.number().int().min(1).max(500),
        /** Gastos fijos del mes sin nómina; null = gastos generales en %. */
        fijosMes: pesosONull,
        gastosGenerales: z.number().min(0).max(1),
        merma: z.number().min(0).max(0.5),
        desperdicioHilo: z.number().min(0).max(1),
        factoresHilo: z.record(z.enum(PUNTADAS), z.number().positive().max(60)),
        mayorista: z.number().min(1).max(10),
        detal: z.number().min(1).max(10),
        iva: z.number().min(0).max(1),
      })
      .strict(),
    /** Precio de confección por prenda en un taller satélite (lo pone la marca). */
    satelite: pesosONull.default(null),
    /** Minutos de corte por prenda (lo pone la marca: no hay tarifa publicada). */
    corteMinutos: z.number().min(0).max(240).nullable().default(null),
  })
  .strict()
export type Costeo = z.infer<typeof costeo>
