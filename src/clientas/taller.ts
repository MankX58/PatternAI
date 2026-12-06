// Clientas y tabla de tallas de la marca (4c) en el navegador: se cargan una vez por sesión y las comparten el molde,
// la ficha y la página Clientas. "Molde para" recuerda en esta pestaña para qué clienta se está eligiendo un diseño.
import { useEffect, useSyncExternalStore } from 'react'
import type { ClientaGuardada } from '../../shared/schemas/clienta.ts'
import type { TablaTallas } from '../../shared/schemas/marca.ts'
import { api } from '../lib/api.ts'
import { authClient } from '../lib/auth-client.ts'

export interface Taller {
  listo: boolean
  tabla?: TablaTallas
  clientas: ClientaGuardada[]
}

const VACIO: Taller = { listo: true, clientas: [] }
const CARGANDO: Taller = { listo: false, clientas: [] }
let estado = CARGANDO
let de: string | undefined // usuaria de lo cargado
let pedido: Promise<void> | undefined
const oyentes = new Set<() => void>()
const suscribir = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}
const avisar = (t: Taller) => {
  estado = t
  for (const f of oyentes) f()
}

function cargar(usuaria: string): Promise<void> {
  if (de !== usuaria) {
    de = usuaria
    pedido = undefined
    avisar(CARGANDO)
  }
  pedido ??= Promise.all([api.marca(), api.clientas()]).then(
    ([m, c]) => avisar({ listo: true, ...(m.brand?.tablaTallas && { tabla: m.brand.tablaTallas }), clientas: c.clientas }),
    () => avisar(VACIO),
  )
  return pedido
}

/** Clientas y tabla de tallas de la usuaria con sesión; sin sesión, vacío. */
export function useTaller(): Taller {
  const { data: session, isPending } = authClient.useSession()
  const t = useSyncExternalStore(suscribir, () => estado)
  const usuaria = session?.user.id
  useEffect(() => {
    if (usuaria) cargar(usuaria)
  }, [usuaria])
  if (isPending || (usuaria && de !== usuaria)) return CARGANDO
  return usuaria ? t : VACIO
}

/** Después de guardar una clienta o la tabla de tallas. */
export async function recargarTaller() {
  pedido = undefined
  if (de) await cargar(de)
}

const PARA = 'confeccia:para'

export interface Para {
  id: string
  nombre: string
  /** Sus últimas medidas, en mm. */
  medidas: Record<string, number>
}

export function leerPara(): Para | undefined {
  try {
    const p = JSON.parse(sessionStorage.getItem(PARA) ?? '') as Para
    return typeof p.id === 'string' && typeof p.nombre === 'string' && typeof p.medidas === 'object' ? p : undefined
  } catch {
    return undefined
  }
}
export const guardarPara = (p: Para) => sessionStorage.setItem(PARA, JSON.stringify(p))
export const olvidarPara = () => sessionStorage.removeItem(PARA)
