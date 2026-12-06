// Plantillas de ficha por tipo de prenda (catalog/plantillas/*.json, 2g).
import type { Plantilla } from '../../shared/schemas/plantilla.ts'

export const PLANTILLAS = Object.values(import.meta.glob<Plantilla>('../../catalog/plantillas/*.json', { eager: true, import: 'default' }))

/** La plantilla que declara este tipo en `tipos`; si ninguna, la genérica (hay test de que siempre existe). */
export const plantillaDe = (tipo: string) => (PLANTILLAS.find((p) => p.tipos.includes(tipo)) ?? PLANTILLAS.find((p) => p.id === 'generica')) as Plantilla

/** La plantilla cuyo nombre es el tipo de prenda de la ficha ("Vestido de baño"); undefined si se escribió otro. */
export const plantillaPorNombre = (nombre: string) => PLANTILLAS.find((p) => p.nombre.toLowerCase() === nombre.trim().toLowerCase())
