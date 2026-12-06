// Creador de faldas y vestidos (4d): FreeSewing dibuja todas las combinaciones de opciones sin errores.
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { dibujar, type Diccionario, type Disenho } from '../../src/molde/motor.ts'
import { TALLAS } from '../../src/molde/tallas.ts'
import Falda from '../../src/molde/propios/falda-creador.ts'
import Vestido from '../../src/molde/propios/vestido-creador.ts'
import VestidoBano from '../../src/molde/propios/vestido-bano-enterizo.ts'
import { OPCIONES_FALDA, OPCIONES_VESTIDO } from '../../src/planos/opciones-creador.ts'

const leer = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T
const dic = (s: string) =>
  ({ es: leer(`catalog/i18n-es/${s}.json`), en: {}, anotaciones: leer('catalog/i18n-es/plugin-annotations.json'), piezas: leer('catalog/i18n-es/_piezas.json'), opciones: {} }) as unknown as Diccionario
const medidas = (id: string) => TALLAS.find((t) => t.id === id)!.medidas

it('falda: todas las combinaciones', () => {
  const d = dic('falda-creador')
  for (const estilo of OPCIONES_FALDA.estilo)
    for (const remate of OPCIONES_FALDA.remate)
      for (const cierre of OPCIONES_FALDA.cierre)
        for (const bolsillos of OPCIONES_FALDA.bolsillos) {
          const r = dibujar(Falda as Disenho, 'falda-creador', { measurements: medidas('dama-M'), options: { estilo, remate, cierre, bolsillos }, sa: 10 }, d)
          expect(r.errores, `${estilo} ${remate} ${cierre} ${bolsillos}`).toEqual([])
          expect(r.piezas.length).toBeGreaterThanOrEqual(2)
        }
})

it('vestido: todas las combinaciones en tallas extremas', () => {
  const d = dic('vestido-creador')
  for (const talla of ['dama-XS', 'dama-M', 'dama-3XL', 'caballero-L'])
    for (const escote of OPCIONES_VESTIDO.escote)
      for (const manga of OPCIONES_VESTIDO.manga)
        for (const union of OPCIONES_VESTIDO.union)
          for (const estilo of OPCIONES_VESTIDO.estilo) {
            const r = dibujar(Vestido as Disenho, 'vestido-creador', { measurements: medidas(talla), options: { escote, manga, union, estilo, cierre: 'atras', bolsillos: 'costura' }, sa: 10 }, d)
            expect(r.errores, `${talla} ${escote} ${manga} ${union} ${estilo}`).toEqual([])
          }
})

it('vestido: la lista de corte nombra cada pieza en español', () => {
  const r = dibujar(Vestido as Disenho, 'vestido-creador', { measurements: medidas('dama-M'), options: {}, sa: 10 }, dic('vestido-creador'))
  expect(r.corte.map((c) => c.pieza).filter((n) => /^[a-z]+[A-Z]/.test(n))).toEqual([])
  expect(r.corte.find((c) => c.materiales.some((m) => m.sesgo))).toBeDefined()
})

/** Caja de los extremos de cada tramo de un `d` (sin los puntos de control, que se salen de la curva). */
function caja(d: string) {
  const n = d.split(/[MLCZz]/).map((c) => c.trim().split(/\s+/).at(-1)).filter((p): p is string => !!p).map((p) => p.split(',').map(Number) as [number, number])
  const xs = n.map((p) => p[0])
  const ys = n.map((p) => p[1])
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
}

it('el margen de costura va por fuera de la línea de costura en todas las piezas propias', () => {
  const casos = [
    [Falda, 'falda-creador', { bolsillos: 'costura', estilo: 'godets', remate: 'vista' }],
    [Falda, 'falda-creador', { bolsillos: 'parche', estilo: 'circular', cierre: 'costado' }],
    [Vestido, 'vestido-creador', { bolsillos: 'costura', manga: 'larga' }],
    [VestidoBano, 'vestido-bano-enterizo', {}],
  ] as const
  for (const [D, slug, options] of casos) {
    const r = dibujar(D as Disenho, slug, { measurements: medidas('dama-M'), options, sa: 10 }, dic(slug))
    const partes = r.svg.split('-part-').slice(1)
    expect(partes.length).toBeGreaterThan(2)
    for (const parte of partes) {
      const costura = /class="(?:fabric|lining|interfacing)" id="[^"]*" d="([^"]+)"/.exec(parte)?.[1]
      const margen = /class="(?:fabric|lining|interfacing) sa" id="[^"]*" d="([^"]+)"/.exec(parte)?.[1]
      if (!costura || !margen) continue
      const [c, m] = [caja(costura), caja(margen)]
      // Por fuera: arriba, abajo y a la derecha (a la izquierda va el doblez o el centro). Hacia adentro daría negativo;
      // en una punta aguda (el godet) FreeSewing corta la esquina, así que basta con 2 mm.
      const q = `${slug} ${parte.slice(0, 40)}`
      expect(m.x1 - c.x1, q).toBeGreaterThan(2)
      expect(c.y0 - m.y0, q).toBeGreaterThan(2)
      expect(m.y1 - c.y1, q).toBeGreaterThan(2)
    }
  }
})
