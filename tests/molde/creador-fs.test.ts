// Creador de faldas y vestidos (4d): FreeSewing dibuja todas las combinaciones de opciones sin errores.
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { dibujar, type Diccionario, type Disenho } from '../../src/molde/motor.ts'
import { TALLAS } from '../../src/molde/tallas.ts'
import Falda from '../../src/molde/propios/falda-creador.ts'
import Vestido from '../../src/molde/propios/vestido-creador.ts'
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
