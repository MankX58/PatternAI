// Las tres hojas de la ficha (3h) en el Excel real: fórmulas vivas con su valor calculado, enlazadas entre hojas.
// Deja tmp/export/ficha-con-costos.xlsx para la comparación en LibreOffice (CI).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import { misCostos, tablaCostos } from '../../shared/schemas/costos.ts'
import { nuevaFicha } from '../../shared/schemas/ficha.ts'
import { plantilla } from '../../shared/schemas/plantilla.ts'
import { armarCosteo, escandallo } from '../../src/costos/escandallo.ts'
import { hojasCosto } from '../../src/costos/hojas.ts'
import { exportWorkbook } from '../../src/lib/xlsx-patch/index.ts'
import { formatoTaller } from '../../src/lib/xlsx-patch/formato-taller.ts'
import { sampleFill } from './sample.ts'

const tabla = tablaCostos.parse(JSON.parse(readFileSync('catalog/costos/medellin.json', 'utf8')))
const vb = plantilla.parse(JSON.parse(readFileSync('catalog/plantillas/vestido-de-bano.json', 'utf8')))

describe('hojas Materiales, Procesos y Costos', () => {
  it('cada total es una fórmula con su valor, y el costo y el precio salen de las otras hojas', async () => {
    const doc = nuevaFicha()
    Object.assign(doc, { consumo: vb.consumo, avios: vb.avios, operaciones: vb.operaciones, procesos: [{ nombre: 'Estampado DTF', cantidad: 1, precio: 'dtf' }] })
    doc.meta.ficha = 'VB-001'
    doc.meta.tipoPrenda = 'Vestido de baño'
    doc.tallas = [{ nombre: 'S', cantidad: 10 }, { nombre: 'M', cantidad: 20 }]
    const c = { ...armarCosteo(doc, tabla, misCostos.parse({}), '2026-12-06'), corteMinutos: 10 }
    const e = escandallo(doc, c)
    const { bytes } = await exportWorkbook(new Uint8Array(readFileSync('server/templates/formato-taller.xlsx')), formatoTaller, { ...sampleFill(), extraSheets: hojasCosto(doc, e, c) })
    mkdirSync('tmp/export', { recursive: true })
    writeFileSync('tmp/export/ficha-con-costos.xlsx', bytes)

    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(Buffer.from(bytes) as unknown as ExcelJS.Buffer)
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Hoja1', 'Materiales', 'Procesos', 'Costos'])
    const buscar = (hoja: string, texto: string) => {
      const ws = wb.getWorksheet(hoja)
      let fila = 0
      ws?.eachRow((r, n) => {
        if (r.getCell(1).value === texto) fila = n
      })
      expect(fila, `${hoja}: ${texto}`).toBeGreaterThan(0)
      return (ws as ExcelJS.Worksheet).getRow(fila)
    }
    const formula = (v: ExcelJS.CellValue) => v as ExcelJS.CellFormulaValue

    const licra = buscar('Materiales', 'Licra de baño')
    expect(formula(licra.getCell(5).value).formula).toBe(`C${licra.number}*D${licra.number}`)
    expect(formula(licra.getCell(5).value).result).toBeCloseTo(0.6 * 1.04 * 32900, 1)
    expect(buscar('Materiales', 'Forro de baño').getCell(2).value).toBe('Lo pone la marca')
    expect(formula(buscar('Procesos', 'Minutos por prenda').getCell(6).value).result).toBeCloseTo(38.5, 6)

    const costo = buscar('Costos', 'Costo por prenda')
    expect(formula(costo.getCell(3).value).result).toBeCloseTo(e.costo, 0)
    expect(formula(buscar('Costos', 'Textiles').getCell(3).value).formula).toMatch(/^Materiales!E\d+$/)
    expect(formula(buscar('Costos', 'Confección').getCell(3).value).formula).toMatch(/^Procesos!F\d+\/0\.8\*/)
    const externos = formula(buscar('Costos', 'Procesos externos').getCell(3).value)
    expect(externos.formula).toMatch(/^Procesos!F\d+$/)
    expect(externos.result).toBe(8500)
    const mayor = formula(buscar('Costos', 'Al por mayor').getCell(3).value)
    expect(mayor.formula).toBe(`$C$${costo.number}*2`)
    expect(mayor.result).toBeCloseTo(e.costo * 2, 0)
    expect(formula(buscar('Costos', 'Costo del lote').getCell(3).value).result).toBeCloseTo(e.costo * 30, 0)
  })
})
