// Revisión con la modista (3l): cada plantilla sale completa, con la columna Corrección vacía y espacio para escribir.
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { plantilla } from '../../shared/schemas/plantilla.ts'
import { hojasRevision } from '../../src/ficha/revision.ts'

const ps = readdirSync('catalog/plantillas').map((f) => plantilla.parse(JSON.parse(readFileSync(`catalog/plantillas/${f}`, 'utf8'))))

describe('hojas de revisión', () => {
  it('guía y una hoja por plantilla con todo lo que la modista revisa', () => {
    const hojas = hojasRevision(ps)
    expect(hojas).toHaveLength(ps.length + 1)
    expect(hojas[0]!.meta?.[0]?.[1]).toContain(`${ps.length} plantillas`)
    for (const [i, p] of ps.entries()) {
      const [specs, puntos, ops, avios, consumo, falta] = hojas[i + 1]!.blocks
      expect(specs!.rows).toHaveLength(p.specs.length)
      expect(puntos!.rows.map((r) => r[0])).toEqual(p.puntosMedida.map((m) => m.codigo))
      expect(ops!.rows).toHaveLength(p.operaciones.length)
      expect(avios!.rows).toHaveLength(p.avios.length)
      expect(consumo!.rows).toHaveLength(p.consumo.length)
      expect(falta!.rows).toHaveLength(4)
      for (const b of [specs, puntos, ops, avios, consumo]) {
        expect(b!.columns.at(-1)!.header).toBe('Corrección')
        expect(b!.rows.every((r) => r.at(-1) === null)).toBe(true)
        expect(b!.widths).toHaveLength(b!.columns.length)
        expect(b!.altoMin).toBeGreaterThanOrEqual(8)
      }
    }
  })
})
