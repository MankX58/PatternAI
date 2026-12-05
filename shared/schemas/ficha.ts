// Documento de una ficha (Formato Taller, página 1). Fuente de los tipos del cliente y de la validación del servidor.
import { z } from 'zod'

const texto = (max: number) => z.string().max(max)

const tela = z.object({ color: texto(40), codigo: texto(30), hilo: texto(40) }).strict()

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
    variantes: z.array(z.object({ base: tela, comp: tela }).strict()).length(3),
    specs: z.array(z.object({ label: texto(40), text: texto(300) }).strict()).max(12),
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

export { IMAGE_MAX_BYTES } from '../limits.ts'
