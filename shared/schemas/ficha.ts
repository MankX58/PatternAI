// Documento de una ficha (Formato Taller, página 1). Fuente de los tipos del cliente y de la validación del servidor.
import { z } from 'zod'
import { ajustesMolde } from './ajustes.ts'
import { costeo } from './costos.ts'
import { avio, consumo, operacion, procesoExterno, puntoMedida } from './plantilla.ts'

const texto = (max: number) => z.string().max(max)

/**
 * `ia`: propuesto por Gemini desde una foto (3d), hasta que la usuaria lo acepta o lo corrige (→ `usuaria`).
 * `anterior`: sugerido desde la última ficha de la usuaria (3e).
 * `tizada`: consumo medido con la tizada de las piezas (4a).
 */
export const PROCEDENCIAS = ['preset', 'regla', 'marca', 'molde', 'plantilla', 'usuaria', 'ia', 'anterior', 'tizada'] as const
export type Procedencia = (typeof PROCEDENCIAS)[number]

const unidad = z.number().min(0).max(1)
export const LETRAS_LUPA = ['A', 'B', 'C'] as const

const tela = z.object({ color: texto(40), codigo: texto(30), hilo: texto(40) }).strict()
/** Tela base en degradado: de 2 a 4 colores en orden, cada uno con su nombre y su HEX. */
const degradado = z.array(z.object({ nombre: texto(40), hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/) }).strict()).min(2).max(4)

export const fichaDoc = z
  .object({
    meta: z
      .object({
        fecha: texto(20),
        responsable: texto(60),
        ficha: texto(30),
        marca: texto(60),
        linea: texto(60),
        coleccion: texto(60),
        tipoPrenda: texto(60),
        descripcion: texto(700),
      })
      .strict(),
    tallas: z
      .array(z.object({ nombre: texto(12), cantidad: z.number().int().min(0).max(1_000_000).nullable() }).strict())
      .max(7),
    curvaColor: z.object({ color: texto(40), cantidad: z.number().int().min(0).max(1_000_000).nullable() }).strict(),
    variantes: z.array(z.object({ base: tela, comp: tela, degradado: degradado.optional() }).strict()).length(3),
    specs: z.array(z.object({ label: texto(40), text: texto(300) }).strict()).max(12),
    // Desde la 2h: lo que trae una ficha creada desde un preset. Opcional (las fichas en blanco no lo tienen).
    /** Preset, talla y opciones de los que salió la ficha. */
    origen: z
      .object({
        preset: texto(60),
        nombre: texto(80),
        talla: texto(12),
        /** Tallas de dama o de caballero (src/molde/tallas.ts). */
        linea: z.enum(['dama', 'caballero']).optional(),
        opciones: z.record(texto(40), z.union([z.string().max(40), z.number(), z.boolean()])),
        /** Medidas propias en mm (2i). Datos personales: solo en la BD de la usuaria, nunca a Gemini; se exportan y se borran con "Mis datos". */
        medidas: z
          .record(texto(40), z.number().min(1).max(3000))
          .refine((m) => Object.keys(m).length <= 60)
          .optional(),
        /** Clienta para la que es el molde (4c): su id y su nombre. */
        clienta: z.object({ id: texto(40), nombre: texto(80) }).strict().optional(),
        /** Ajustes de la prueba sobre el molde (4e), en orden. */
        ajustes: ajustesMolde.optional(),
      })
      .strict()
      .optional(),
    /** De dónde salió cada parte (clave = campo: meta.descripcion, specs, corte…); lo que la usuaria cambia pasa a `usuaria`. */
    procedencia: z.record(texto(40), z.enum(PROCEDENCIAS)).optional(),
    /** Lista de corte sacada del molde. */
    corte: z
      .array(z.object({ pieza: texto(60), cantidad: z.number().int().min(1).max(100), material: texto(40), como: texto(120) }).strict())
      .max(40)
      .optional(),
    consumo: z.array(consumo).max(10).optional(),
    puntosMedida: z.array(puntoMedida).max(40).optional(),
    operaciones: z.array(operacion).max(60).optional(),
    avios: z.array(avio).max(40).optional(),
    /** Procesos externos (3g): estampado, bordado… */
    procesos: z.array(procesoExterno).max(10).optional(),
    /** Foto de precios y parámetros del día en que se costeó (3g). */
    costeo: costeo.optional(),
    /** Plano compuesto (3c): números sobre el dibujo y lupas. Coordenadas de 0 a 1 sobre el dibujo base. */
    croquis: z
      .object({
        /** n = número de la especificación (specs[n - 1]); (x, y) el punto en la prenda; (lx, ly) dónde va el número. */
        callouts: z.array(z.object({ n: z.number().int().min(1).max(12), x: unidad, y: unidad, lx: unidad, ly: unidad }).strict()).max(12),
        /** Vista de detalle: zona circular del dibujo (r relativo al lado menor) que se amplía al costado. */
        lupas: z.array(z.object({ letra: z.enum(LETRAS_LUPA), x: unidad, y: unidad, r: z.number().min(0.02).max(0.5), texto: texto(140) }).strict()).max(3),
      })
      .strict()
      .optional(),
  })
  .strict()

export type FichaDoc = z.infer<typeof fichaDoc>

const telaVacia = () => ({ color: '', codigo: '', hilo: '' })

export function nuevaFicha(): FichaDoc {
  return {
    meta: { fecha: '', responsable: '', ficha: '', marca: '', linea: '', coleccion: '', tipoPrenda: '', descripcion: '' },
    tallas: ['S', 'M', 'L'].map((nombre) => ({ nombre, cantidad: null })),
    curvaColor: { color: '', cantidad: null },
    variantes: [0, 1, 2].map(() => ({ base: telaVacia(), comp: telaVacia() })),
    specs: [],
  }
}

/** Ranuras de imagen de la plantilla (formato-taller.ts → images). */
export const imageSlot = z.enum(['plano', 'paleta.0', 'paleta.1', 'paleta.2'])
export type ImageSlot = z.infer<typeof imageSlot>
/** Lo que se guarda: las ranuras del Excel más el dibujo base del plano (sin números ni lupas), que no va al Excel. */
export const slotGuardado = z.enum([...imageSlot.options, 'plano.base'])
export type SlotGuardado = z.infer<typeof slotGuardado>
export type Croquis = NonNullable<FichaDoc['croquis']>

export { IMAGE_MAX_BYTES } from '../limits.ts'
