// Ajustes de la prueba sobre el molde (4e): van con el proyecto (FichaDoc.origen.ajustes) y se aplican en orden.
// Posiciones en mm desde la esquina de arriba a la izquierda de la caja de la pieza; cantidades en mm.
import { z } from 'zod'

const pieza = z.string().min(1).max(120)
const pos = z.number().min(-3000).max(3000)
const cuanto = (n: number) => z.number().min(-n).max(n)

export const ajusteMolde = z.discriminatedUnion('tipo', [
  /** Alargar (mm > 0) o acortar a la altura y: cortar y separar (o recoger) la pieza en esa línea. */
  z.object({ tipo: z.literal('largo'), pieza, y: pos, mm: cuanto(300) }).strict(),
  /** Ensanchar (> 0) o entallar en la línea vertical x: lo de la derecha se corre, de `arriba` a `abajo` en degradé. */
  z.object({ tipo: z.literal('ancho'), pieza, x: pos, arriba: cuanto(200), abajo: cuanto(200) }).strict(),
  /** Subir o bajar el escote o la sisa: corre lo que está a menos de r del punto, más cerca más. */
  z.object({ tipo: z.literal('zona'), pieza, x: pos, y: pos, r: z.number().min(10).max(300), dx: cuanto(100), dy: cuanto(100) }).strict(),
  z.object({ tipo: z.literal('piquete'), pieza, x: pos, y: pos }).strict(),
  z.object({ tipo: z.literal('texto'), pieza, x: pos, y: pos, texto: z.string().trim().min(1).max(60) }).strict(),
  /** Línea de hilo vertical en x, de y0 a y1. */
  z.object({ tipo: z.literal('hilo'), pieza, x: pos, y0: pos, y1: pos }).strict(),
])

export const ajustesMolde = z.array(ajusteMolde).max(40)

export type AjusteMolde = z.infer<typeof ajusteMolde>
export type TipoAjuste = AjusteMolde['tipo']
