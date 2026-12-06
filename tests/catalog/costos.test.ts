// Datos de mercado (3f): la tabla de Medellín tiene fuente para cada precio y las plantillas solo apuntan a precios
// que existen; los minutos suman dentro del rango publicado y cada costura tiene puntada con factor de hilo.
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { tablaCostos } from '../../shared/schemas/costos.ts'
import { PUNTADAS_MAQUINA, plantilla } from '../../shared/schemas/plantilla.ts'

const tabla = tablaCostos.parse(JSON.parse(readFileSync('catalog/costos/medellin.json', 'utf8')))
const precios = new Map(tabla.items.map((i) => [i.id, i]))
const DIR = 'catalog/plantillas'
const todas = readdirSync(DIR).map((f) => plantilla.parse(JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'))))

describe('tabla de costos de Medellín', () => {
  it('ids únicos y mínimo ≤ mediana ≤ máximo', () => {
    expect(precios.size).toBe(tabla.items.length)
    for (const i of tabla.items) {
      if (i.mediana === null) continue
      if (i.min !== undefined) expect(i.min, i.id).toBeLessThanOrEqual(i.mediana)
      if (i.max !== undefined) expect(i.max, i.id).toBeGreaterThanOrEqual(i.mediana)
    }
  })

  it('las máquinas traen vida útil y todas las puntadas su factor de hilo', () => {
    for (const i of tabla.items.filter((x) => x.categoria === 'maquina')) expect(i.vidaUtilAnios, i.id).toBeGreaterThan(0)
    for (const lista of Object.values(PUNTADAS_MAQUINA)) for (const p of lista) expect(tabla.hilo.factores[p], p).toBeDefined()
  })

  it('el esquema rechaza un precio sin fuente', () => {
    const malo = { ...tabla, items: [{ id: 'x1', nombre: 'X', categoria: 'avio', unidad: 'u', mediana: 100, confianza: 'baja', fuentes: [] }] }
    expect(tablaCostos.safeParse(malo).success).toBe(false)
  })
})

describe('plantillas con precios y minutos', () => {
  it('cada material y avío dice su precio (o null: lo pone la marca) y el precio existe', () => {
    for (const p of todas) {
      for (const c of p.consumo) {
        expect(c.precio, `${p.id}: ${c.material}`).not.toBeUndefined()
        if (!c.precio) continue
        const i = precios.get(c.precio)
        expect(i?.categoria, `${p.id}: ${c.precio}`).toBe('tela')
        expect(c.anchoCm, `${p.id}: ${c.material} va al ancho de su tela`).toBe(i?.anchoCm)
      }
      for (const a of p.avios) {
        expect(a.precio, `${p.id}: ${a.nombre}`).not.toBeUndefined()
        if (!a.precio) continue
        const i = precios.get(a.precio)
        expect(i, `${p.id}: ${a.precio}`).toBeDefined()
        expect(i!.unidad, `${p.id}: ${a.nombre}`).toBe(a.unidad === 'un' ? 'u' : a.unidad)
      }
      for (const a of p.avios.filter((x) => x.largoDe)) {
        expect(a.cantidad, `${p.id}: ${a.nombre}`).toBeNull()
        expect(p.operaciones.find((o) => o.operacion === a.largoDe)?.largoCm, `${p.id}: ${a.largoDe}`).toBeGreaterThan(0)
      }
    }
  })

  it('con fuente de tiempos: cada operación tiene minutos, la suma cae en el rango y cada costura su puntada y largo', () => {
    for (const p of todas) {
      for (const o of p.operaciones) {
        const validas = PUNTADAS_MAQUINA[o.maquina]
        if (validas) expect(validas, `${p.id}: ${o.operacion}`).toContain(o.puntada)
        else expect(o.puntada, `${p.id}: ${o.operacion} no cose`).toBeUndefined()
      }
      if (!p.tiempos) {
        expect(p.operaciones.every((o) => o.minutos === undefined), p.id).toBe(true)
        continue
      }
      expect(p.tiempos.minimo).toBeLessThan(p.tiempos.maximo)
      for (const o of p.operaciones) {
        expect(o.minutos, `${p.id}: ${o.operacion}`).toBeGreaterThan(0)
        if (o.puntada) expect(o.largoCm, `${p.id}: ${o.operacion}`).toBeGreaterThan(0)
      }
      const suma = p.operaciones.reduce((s, o) => s + (o.minutos ?? 0), 0)
      expect(suma, p.id).toBeGreaterThanOrEqual(p.tiempos.minimo)
      expect(suma, p.id).toBeLessThanOrEqual(p.tiempos.maximo)
    }
  })
})
