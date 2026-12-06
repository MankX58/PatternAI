// Escandallo determinista (3g): cada número se puede rehacer a mano con la tabla de Medellín.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { costeo as esquemaCosteo, misCostos, tablaCostos } from '../../shared/schemas/costos.ts'
import { fichaDoc, nuevaFicha, type FichaDoc } from '../../shared/schemas/ficha.ts'
import { plantilla } from '../../shared/schemas/plantilla.ts'
import { armarCosteo, completarCosteo, costoMinuto, escandallo } from '../../src/costos/escandallo.ts'

const tabla = tablaCostos.parse(JSON.parse(readFileSync('catalog/costos/medellin.json', 'utf8')))
const vb = plantilla.parse(JSON.parse(readFileSync('catalog/plantillas/vestido-de-bano.json', 'utf8')))

function ficha(): FichaDoc {
  const d = nuevaFicha()
  d.consumo = vb.consumo
  d.avios = vb.avios
  d.operaciones = vb.operaciones
  d.tallas = [{ nombre: 'S', cantidad: 10 }, { nombre: 'M', cantidad: 20 }]
  return d
}

describe('costo del minuto', () => {
  it('salario mínimo con la carga del empleador ÷ 12.600 minutos', () => {
    expect(costoMinuto(tabla)).toBeCloseTo((1750905 * 1.71) / 12600, 6) // ≈ 237,6
    expect(costoMinuto(tabla, { empleador: 'exonerado' })).toBeCloseTo((1750905 * 1.58) / 12600, 6) // ≈ 219,6
    expect(costoMinuto(tabla, { arl: 3, salario: 2_000_000 })).toBeCloseTo((2_000_000 * (1.71 + 0.02436 - 0.00522)) / 12600, 6)
  })
})

describe('escandallo del vestido de baño con la tabla de Medellín', () => {
  const doc = ficha()
  const c = armarCosteo(doc, tabla, undefined, '2026-12-06')
  const e = escandallo(doc, c)

  it('la foto de precios es válida y la ficha la acepta', () => {
    expect(esquemaCosteo.safeParse(c).success).toBe(true)
    expect(fichaDoc.safeParse({ ...doc, costeo: c }).success).toBe(true)
    expect(c.precios['licra-bano']).toMatchObject({ valor: 32900, origen: 'tabla' })
    expect(c.precios['forro-bano']).toMatchObject({ valor: null })
    expect(c.precios['maquina-fileteadora']).toMatchObject({ valor: 1855900, vida: 10 })
  })

  it('tela = metros × (1 + merma) × precio; lo que no tiene precio queda en "faltan"', () => {
    expect(e.telas[0]).toMatchObject({ nombre: 'Licra de baño', precio: 32900 })
    expect(e.telas[0]!.total).toBeCloseTo(0.6 * 1.04 * 32900, 6)
    expect(e.telas[1]!.total).toBeNull()
    expect(e.faltan).toEqual(expect.arrayContaining(['Forro de baño', 'Resorte de baño 8 mm', 'Protector higiénico', 'Corte']))
  })

  it('elástico medido por el largo de su operación × tensión', () => {
    expect(e.avios.find((a) => a.nombre === 'Resorte de baño 10 mm')!.cantidad).toBeCloseTo(1.1 * 0.8, 6)
    expect(e.avios.find((a) => a.nombre === 'Etiqueta de marca')).toMatchObject({ cantidad: 1, precio: 130, total: 130 })
  })

  it('hilo = largo × factor de la puntada × 1,15, al precio por metro del cono o de la hilaza', () => {
    const plana = (160 / 100) * 2.5 * 1.15
    const zigzag = (16 / 100) * 7 * 1.15
    const hilo = e.hilos.find((h) => h.clave === 'hilo-poliester')!
    expect(hilo.cantidad).toBeCloseTo(plana + zigzag, 6)
    expect(hilo.precio).toBeCloseTo(9900 / 4572, 6)
    const looper = ((25 + 45 + 80 + 110 + 160) / 100) * 18 * 1.15 + (270 / 100) * 18 * 1.15
    expect(e.hilos.find((h) => h.clave === 'hilaza')!.cantidad).toBeCloseTo(looper, 6)
  })

  it('confección = minutos ÷ eficiencia × costo del minuto; gastos generales 15 %; precio ×2 y ×3 con IVA aparte', () => {
    expect(e.confeccion.minutos).toBeCloseTo(38.5, 6)
    expect(e.confeccion.valor).toBeCloseTo((38.5 / 0.8) * c.parametros.minuto, 6)
    expect(e.cif.gastos).toBeCloseTo(e.confeccion.valor! * 0.15, 6)
    expect(e.cif.depreciacion).toBeGreaterThan(0)
    expect(e.costo).toBeCloseTo(Object.values(e.subtotal).reduce((a, b) => a + b, 0), 6)
    expect(e.precio.mayorista).toBeCloseTo(e.costo * 2, 6)
    expect(e.precio.detalIva).toBeCloseTo(e.costo * 3 * 1.19, 6)
    expect(e.lote).toEqual({ prendas: 30, costo: e.costo * 30 })
    expect(e.equilibrio).toBeNull()
  })
})

describe('Mis costos y precios propios', () => {
  it('precio de la marca, el de la usuaria se conserva al actualizar y los gastos del mes dan el punto de equilibrio', () => {
    const doc = ficha()
    const mc = misCostos.parse({ arriendo: 1_500_000, servicios: 300_000, operarias: 3, precios: { 'forro-bano': { valor: 15000, proveedor: 'Proveedor X' } } })
    let c = armarCosteo(doc, tabla, mc, '2026-12-06')
    expect(c.precios['forro-bano']).toEqual({ valor: 15000, origen: 'marca', proveedor: 'Proveedor X' })
    c.precios['licra-bano'] = { valor: 30000, origen: 'usuaria' }
    c = armarCosteo(doc, tabla, mc, '2026-12-07', c)
    expect(c.precios['licra-bano']).toEqual({ valor: 30000, origen: 'usuaria' })
    expect(c.fecha).toBe('2026-12-07')

    const e = escandallo(doc, c)
    const efectivos = 38.5 / 0.8
    expect(e.cif.gastos).toBeCloseTo((1_800_000 * efectivos) / (3 * 12600), 6)
    const nomina = 3 * c.parametros.minuto * 12600
    expect(e.equilibrio!.fijos).toBeCloseTo(1_800_000 + nomina, 6)
    expect(e.equilibrio!.prendas).toBe(Math.ceil(e.equilibrio!.fijos / e.equilibrio!.margen))
  })

  it('completar la foto agrega solo lo nuevo y, si no hay nada, devuelve la misma (sin bucles en el editor)', () => {
    const doc = ficha()
    const c = armarCosteo(doc, tabla, undefined, '2026-12-06')
    expect(completarCosteo(doc, tabla, undefined, c)).toBe(c) // zigzag y manual no tienen precio: no cuentan como faltantes
    doc.procesos = [{ nombre: 'Bordado', cantidad: 1, precio: 'bordado' }]
    const c2 = completarCosteo(doc, tabla, undefined, c)
    expect(c2.precios.bordado).toMatchObject({ valor: 6500 })
    expect(c2.fecha).toBe('2026-12-06')
  })

  it('taller satélite: la confección es el precio por prenda que pone la marca', () => {
    const doc = ficha()
    const c = armarCosteo(doc, tabla, { confeccion: 'satelite' }, '2026-12-06')
    expect(escandallo(doc, c).faltan).toContain('Precio del taller satélite')
    const e = escandallo(doc, { ...c, satelite: 6000, corteMinutos: 10 })
    expect(e.confeccion.valor).toBe(6000)
    expect(e.confeccion.corte).toBeCloseTo((10 / 0.8) * c.parametros.minuto, 6)
  })
})
