// Memoria del catálogo en esta pestaña: la búsqueda y el último patrón abierto.
// Así "Volver al catálogo" deja todo como estaba y resalta el patrón del que se viene.
import type { Filtros } from './buscar.ts'

const BUSQUEDA = 'confeccia:catalogo'
const VISTO = 'confeccia:visto'

export function leerBusqueda(): Filtros {
  try {
    const f = JSON.parse(sessionStorage.getItem(BUSQUEDA) ?? '') as Filtros
    return typeof f.q === 'string' ? f : { q: '' }
  } catch {
    return { q: '' }
  }
}

export const guardarBusqueda = (f: Filtros) => sessionStorage.setItem(BUSQUEDA, JSON.stringify(f))

export const marcarVisto = (slug: string) => sessionStorage.setItem(VISTO, slug)

/** El último patrón abierto. Se olvida después de resaltarlo, para que no se repita. */
export const leerVisto = () => sessionStorage.getItem(VISTO) ?? undefined
export const olvidarVisto = () => sessionStorage.removeItem(VISTO)
