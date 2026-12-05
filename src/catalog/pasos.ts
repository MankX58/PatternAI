// Paso a paso disponible por diseño: cada JSON se carga solo cuando se abre su pestaña.
import type { Pasos } from './pasos-tipos.ts'

const ARCHIVOS = import.meta.glob<Pasos>('./pasos/*.json', { import: 'default' })
export const cargarPasos = (slug: string) => ARCHIVOS[`./pasos/${slug}.json`]?.()
export const tienePasos = (slug: string) => `./pasos/${slug}.json` in ARCHIVOS
