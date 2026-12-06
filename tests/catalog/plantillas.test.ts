// Plantillas de ficha por tipo de prenda (2g): datos válidos y cada tipo del catálogo con su plantilla.
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { plantilla, MAQUINAS } from '../../shared/schemas/plantilla.ts'
import { TIPOS } from '../../catalog/es.ts'

const DIR = 'catalog/plantillas'
const todas = readdirSync(DIR).map((f) => ({ f, p: plantilla.parse(JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'))) }))
const app = JSON.parse(readFileSync('src/i18n/es-CO/app.json', 'utf8')) as { plantilla: { maquinas: Record<string, string> } }

describe('plantillas por tipo de prenda', () => {
  it('el nombre del archivo es el id', () => {
    for (const { f, p } of todas) expect(f).toBe(`${p.id}.json`)
  })

  it('cada tipo del catálogo está en exactamente una plantilla', () => {
    for (const tipo of TIPOS) expect(todas.filter(({ p }) => p.tipos.includes(tipo)).map(({ p }) => p.id), tipo).toHaveLength(1)
    const conocidos = new Set<string>(TIPOS)
    for (const { p } of todas) for (const t of p.tipos) expect(conocidos.has(t), `${p.id}: ${t}`).toBe(true)
  })

  it('cada plantilla tiene su propio prefijo de número de ficha (3e)', () => {
    const prefijos = todas.map(({ p }) => p.prefijo)
    expect(new Set(prefijos).size).toBe(prefijos.length)
  })

  it('códigos de medida, especificaciones y avíos sin repetir', () => {
    for (const { p } of todas) {
      for (const lista of [p.puntosMedida.map((m) => m.codigo), p.specs.map((s) => s.label), p.avios.map((a) => a.nombre), p.consumo.map((c) => c.material)])
        expect(new Set(lista).size, p.id).toBe(lista.length)
    }
  })

  it('cada máquina tiene nombre en español', () => {
    for (const m of MAQUINAS) expect(app.plantilla.maquinas[m], m).toBeTruthy()
  })
})
