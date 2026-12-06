// "Tu ficha está al N %" (3c): lo que una ficha necesita para salir completa, y a qué campo ir por lo que falta.
// Puro (se prueba en Node). `ir` es el id del campo en el editor.
import type { FichaDoc } from '../../shared/schemas/ficha.ts'

export const META_AVANCE = ['ficha', 'fecha', 'responsable', 'marca', 'linea', 'coleccion', 'tipoPrenda', 'descripcion'] as const
export interface Item { clave: string; hecho: boolean; ir: string }

export function avance(doc: FichaDoc, conPlano: boolean): { pct: number; items: Item[] } {
  const sinCantidad = doc.tallas.findIndex((t) => t.nombre.trim() && t.cantidad === null)
  const items: Item[] = [
    ...META_AVANCE.map((k) => ({ clave: `meta.${k}`, hecho: doc.meta[k].trim() !== '', ir: `f-meta-${k}` })),
    { clave: 'tallas', hecho: doc.tallas.some((t) => t.nombre.trim()), ir: 'f-talla-0' },
    { clave: 'cantidades', hecho: doc.tallas.some((t) => t.nombre.trim()) && sinCantidad < 0, ir: `f-cant-${Math.max(0, sinCantidad)}` },
    { clave: 'color', hecho: (doc.variantes[0]?.base.color.trim() ?? '') !== '', ir: 'f-var-0-base-color' },
    { clave: 'plano', hecho: conPlano, ir: 'f-plano' },
    { clave: 'specs', hecho: doc.specs.some((s) => s.label.trim() && s.text.trim()), ir: 'f-spec-0' },
  ]
  return { pct: Math.round((items.filter((i) => i.hecho).length / items.length) * 100), items }
}
