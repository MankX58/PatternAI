// Web Worker del molde: carga el diseño bajo demanda (import dinámico) y lo dibuja sin bloquear la página.
import { DISENOS } from './disenos.gen.ts'
import { dibujar, type Ajustes, type Diccionario, type Disenho, type Resultado, type TextosDiseno } from './motor.ts'

export type Pedido = { id: number; slug: string; ajustes: Ajustes }
export type Respuesta = { id: number; ok: true; resultado: Resultado } | { id: number; ok: false; error: string }

import anotaciones from '../../catalog/i18n-es/plugin-annotations.json'
import piezas from '../../catalog/i18n-es/_piezas.json'
import opciones from '../../catalog/i18n-es/_opciones.json'

const traducciones = import.meta.glob<{ default: TextosDiseno }>('../../catalog/i18n-es/*.json')

const cache = new Map<string, Promise<{ D: Disenho; dic: Diccionario }>>()

function cargar(slug: string) {
  let p = cache.get(slug)
  if (!p) {
    const cargador = DISENOS[slug]
    if (!cargador) return Promise.reject(new Error(`No hay molde para ${slug}`))
    p = Promise.all([cargador(), traducciones[`../../catalog/i18n-es/${slug}.json`]?.() ?? Promise.resolve({ default: {} })]).then(([m, es]) => ({
      // Los de FreeSewing exportan la clase con el nombre del diseño (Aaron); los propios, por defecto.
      D: (m.default ?? m[slug.charAt(0).toUpperCase() + slug.slice(1)]) as Disenho,
      dic: {
        es: es.default,
        en: ((m.i18n as { en?: TextosDiseno } | undefined)?.en ?? {}),
        anotaciones,
        piezas,
        opciones,
      },
    }))
    cache.set(slug, p)
  }
  return p
}

self.onmessage = async (e: MessageEvent<Pedido>) => {
  const { id, slug, ajustes } = e.data
  try {
    const { D, dic } = await cargar(slug)
    self.postMessage({ id, ok: true, resultado: dibujar(D, slug, ajustes, dic) } satisfies Respuesta)
  } catch (err) {
    self.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) } satisfies Respuesta)
  }
}
