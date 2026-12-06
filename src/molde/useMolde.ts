// Pide el molde al Web Worker. Si la usuaria cambia algo mientras se dibuja, solo cuenta el último pedido.
import { useEffect, useState } from 'react'
import type { Ajustes, Resultado } from './motor.ts'
import type { Tizada } from './tizada.ts'
import type { Pedido, PedidoTizada, Respuesta } from './worker.ts'

let worker: Worker | undefined
let siguiente = 0
const pendientes = new Map<number, (r: Respuesta) => void>()

type SinId<T> = T extends unknown ? Omit<T, 'id'> : never

function pedir(pedido: SinId<Pedido>): Promise<Respuesta> {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<Respuesta>) => {
      pendientes.get(e.data.id)?.(e.data)
      pendientes.delete(e.data.id)
    }
  }
  const id = ++siguiente
  const w = worker
  return new Promise((resolve) => {
    pendientes.set(id, resolve)
    w.postMessage({ ...pedido, id } as Pedido)
  })
}

export type EstadoMolde = { cargando: boolean; resultado?: Resultado; error?: string }

export function useMolde(slug: string, ajustes: Ajustes): EstadoMolde {
  const clave = `${slug}|${JSON.stringify(ajustes)}`
  // Se conserva el último molde mientras se dibuja el nuevo; `cargando` sale de comparar la clave.
  const [hecho, setHecho] = useState<{ clave: string; resultado?: Resultado; error?: string }>({ clave: '' })
  useEffect(() => {
    let vigente = true
    // Pequeña espera para no dibujar en cada paso de un deslizador.
    const t = setTimeout(() => {
      void pedir({ slug, ajustes: JSON.parse(clave.slice(slug.length + 1)) as Ajustes }).then((r) => {
        if (vigente) setHecho(r.ok ? { clave, resultado: 'resultado' in r ? r.resultado : undefined } : { clave, error: r.error })
      })
    }, 150)
    return () => {
      vigente = false
      clearTimeout(t)
    }
  }, [slug, clave])
  return { cargando: hecho.clave !== clave, resultado: hecho.resultado, ...(hecho.clave === clave && hecho.error ? { error: hecho.error } : {}) }
}

export type EstadoTizada = { cargando: boolean; tizada?: Tizada; error?: string }

/** La tizada se arma en el Worker (dibuja el molde en cada talla y tiende las piezas). Sin pedido, nada. */
export function useTizada(slug: string, pedido: PedidoTizada | undefined): EstadoTizada {
  const clave = pedido ? JSON.stringify(pedido) : ''
  const [hecho, setHecho] = useState<{ clave: string; tizada?: Tizada; error?: string }>({ clave: '' })
  useEffect(() => {
    if (!clave) return
    let vigente = true
    const t = setTimeout(() => {
      void pedir({ slug, tizada: JSON.parse(clave) as PedidoTizada }).then((r) => {
        if (vigente) setHecho(r.ok ? { clave, tizada: 'tizada' in r ? r.tizada : undefined } : { clave, error: r.error })
      })
    }, 250)
    return () => {
      vigente = false
      clearTimeout(t)
    }
  }, [slug, clave])
  return { cargando: Boolean(clave) && hecho.clave !== clave, tizada: hecho.tizada, ...(hecho.clave === clave && hecho.error ? { error: hecho.error } : {}) }
}
