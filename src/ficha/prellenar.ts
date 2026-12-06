// Menos datos que escribir (3e). Puro (se prueba en Node): a una ficha nueva le pone el número que sigue para su tipo
// (VB-001, VB-002…) y completa lo vacío con la última ficha de la usuaria, mejor si es del mismo tipo de prenda.
// Lo sugerido queda con procedencia `anterior` (o `regla`) y deja de serlo en cuanto la usuaria lo edita.
import type { FichaDoc, Procedencia } from '../../shared/schemas/ficha.ts'

export interface Anterior {
  meta: FichaDoc['meta']
  tallas: FichaDoc['tallas']
}

/** El número que sigue al mayor que ya existe con ese prefijo, con 3 cifras. */
export function siguienteNumero(prefijo: string, existentes: string[]): string {
  const patron = new RegExp(`^${prefijo}-(\\d+)`, 'i')
  const mayor = Math.max(0, ...existentes.map((n) => Number(patron.exec(n.trim())?.[1] ?? 0)))
  return `${prefijo}-${String(mayor + 1).padStart(3, '0')}`
}

const HEREDABLES = ['marca', 'responsable', 'coleccion', 'linea'] as const

/** `fichas`: las de la usuaria, de la más reciente a la más vieja (como las da GET /api/sheets). */
export function prellenar(doc: FichaDoc, prefijo: string, fichas: Anterior[], hoy: string): FichaDoc {
  const d = structuredClone(doc)
  const proc: Record<string, Procedencia> = { ...d.procedencia }
  if (!d.meta.ficha.trim()) {
    d.meta.ficha = siguienteNumero(prefijo, fichas.map((f) => f.meta.ficha))
    proc['meta.ficha'] = 'regla'
  }
  if (!d.meta.fecha) {
    d.meta.fecha = hoy
    proc['meta.fecha'] = 'regla'
  }
  const ultima = fichas.find((f) => f.meta.tipoPrenda && f.meta.tipoPrenda === d.meta.tipoPrenda) ?? fichas[0]
  if (ultima) {
    for (const k of HEREDABLES) {
      if (d.meta[k].trim() || !ultima.meta[k].trim()) continue
      d.meta[k] = ultima.meta[k]
      proc[`meta.${k}`] = 'anterior'
    }
    // La curva y las cantidades de la última ficha, si las tenía: suele repetirse el pedido.
    if (ultima.tallas.some((t) => t.cantidad !== null)) {
      d.tallas = ultima.tallas.map((t) => ({ ...t }))
      proc.tallas = 'anterior'
    }
  }
  return { ...d, procedencia: proc }
}
