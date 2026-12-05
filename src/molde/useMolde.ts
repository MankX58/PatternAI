// Pide el molde al Web Worker. Si la usuaria cambia algo mientras se dibuja, solo cuenta el último pedido.
import { useEffect, useState } from 'react'
import type { Ajustes, Resultado } from './motor.ts'
import type { Pedido, Respuesta } from './worker.ts'

let worker: Worker | undefined
let siguiente = 0
const pendientes = new Map<number, (r: Respuesta) => void>()

function pedir(slug: string, ajustes: Ajustes): Promise<Respuesta> {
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
    w.postMessage({ id, slug, ajustes } satisfies Pedido)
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
      void pedir(slug, JSON.parse(clave.slice(slug.length + 1)) as Ajustes).then((r) => {
        if (vigente) setHecho(r.ok ? { clave, resultado: r.resultado } : { clave, error: r.error })
      })
    }, 150)
    return () => {
      vigente = false
      clearTimeout(t)
    }
  }, [slug, clave])
  return { cargando: hecho.clave !== clave, resultado: hecho.resultado, ...(hecho.clave === clave && hecho.error ? { error: hecho.error } : {}) }
}
