// Web Worker del molde: carga el diseño bajo demanda (import dinámico) y lo dibuja sin bloquear la página.
import { DISENOS } from './disenos.gen.ts'
import { dibujar, type Ajustes, type Diccionario, type Disenho, type Resultado, type TextosDiseno } from './motor.ts'
import { tizada, type OpcionesTizada, type Tizada } from './tizada.ts'
import { aplicarAjustes } from './ajustesMolde.ts'
import type { AjusteMolde } from '../../shared/schemas/ajustes.ts'

/** Tizada (4a): el molde en cada talla y cuántas prendas de cada una, con los ajustes de la prueba (4e). */
export type PedidoTizada = { tallas: { nombre: string; ajustes: Ajustes; cantidad: number }[]; opciones: OpcionesTizada; ajustesMolde?: AjusteMolde[] }
export type Pedido = { id: number; slug: string; ajustes: Ajustes } | { id: number; slug: string; tizada: PedidoTizada }
export type Respuesta = { id: number; ok: true; resultado: Resultado } | { id: number; ok: true; tizada: Tizada } | { id: number; ok: false; error: string }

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
  const { id, slug } = e.data
  try {
    const { D, dic } = await cargar(slug)
    if ('tizada' in e.data) {
      const p = e.data.tizada
      const tallas = p.tallas.map((t) => ({ ...aplicarAjustes(dibujar(D, slug, t.ajustes, dic), p.ajustesMolde), nombre: t.nombre, cantidad: t.cantidad }))
      self.postMessage({ id, ok: true, tizada: tizada(tallas, p.opciones) } satisfies Respuesta)
    } else self.postMessage({ id, ok: true, resultado: dibujar(D, slug, e.data.ajustes, dic) } satisfies Respuesta)
  } catch (err) {
    self.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) } satisfies Respuesta)
  }
}
