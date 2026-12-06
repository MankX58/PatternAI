// Cotizar y compartir (4f): cuentas de la cotización, compras por proveedor y orden de corte; sin datos de otra clienta.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import i18n from 'i18next'
import app from '../../src/i18n/es-CO/app.json'
import { tablaCostos } from '../../shared/schemas/costos.ts'
import { nuevaFicha, type FichaDoc } from '../../shared/schemas/ficha.ts'
import { plantilla } from '../../shared/schemas/plantilla.ts'
import { armarCosteo, escandallo } from '../../src/costos/escandallo.ts'
import { cotizacion, enlaceWhatsApp, listaCompras, ordenCorte, prendasDe, textoCompras, textoCotizacion, textoOrden } from '../../src/ficha/compartir.ts'

await i18n.init({ lng: 'es-CO', resources: { 'es-CO': { translation: app } }, interpolation: { escapeValue: false } })
const t = i18n.t.bind(i18n) as unknown as (k: string, o?: Record<string, unknown>) => string
const tabla = tablaCostos.parse(JSON.parse(readFileSync('catalog/costos/medellin.json', 'utf8')))
const vb = plantilla.parse(JSON.parse(readFileSync('catalog/plantillas/vestido-de-bano.json', 'utf8')))

function ficha(): FichaDoc {
  const d = nuevaFicha()
  d.meta = { ...d.meta, ficha: 'VB-007', marca: 'Taller Uno', responsable: 'Ana', tipoPrenda: 'Vestido de baño', descripcion: 'Enterizo con escote en V.' }
  d.consumo = vb.consumo
  d.avios = vb.avios
  d.operaciones = vb.operaciones
  d.corte = [{ pieza: 'Delantero', cantidad: 1, material: 'Tela principal', como: 'Al doblez' }]
  d.tallas = [{ nombre: 'S', cantidad: 2 }, { nombre: 'M', cantidad: 3 }, { nombre: '', cantidad: null }]
  // Proyecto a medida de una clienta: sus medidas son datos personales y no salen en nada de lo que se comparte.
  d.origen = { preset: 'vestido-bano-enterizo', nombre: 'Vestido de baño enterizo', talla: 'M', opciones: {}, medidas: { waist: 731, hips: 1013 }, clienta: { id: 'c1', nombre: 'Marta Gómez' } }
  return d
}

describe('cotización', () => {
  const doc = ficha()
  const c = cotizacion(doc, { para: ' Marta ', unitario: 120_000.4, cantidad: 2, abono: 500_000, entrega: '2026-12-20', conIva: true, hoy: '2026-12-06' })

  it('total = precio × cantidad, el abono no pasa del total y el saldo es lo que falta', () => {
    expect(c).toMatchObject({ para: 'Marta', unitario: 120_000, cantidad: 2, total: 240_000, abono: 240_000, saldo: 0, prenda: 'Vestido de baño enterizo' })
    expect(cotizacion(doc, { para: '', unitario: 100_000, cantidad: 1, abono: 40_000, entrega: '', conIva: false, hoy: '' })).toMatchObject({ total: 100_000, abono: 40_000, saldo: 60_000 })
  })

  it('el texto de WhatsApp trae precio, abono y entrega, y ninguna medida', () => {
    const texto = textoCotizacion(c, t)
    expect(texto).toContain('Marta')
    expect(texto).toContain('$ 240.000')
    expect(texto).toContain('20 de diciembre de 2026')
    expect(texto).not.toMatch(/731|1013|73,1|101,3|Gómez/)
    const url = enlaceWhatsApp(texto)
    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe(texto)
  })

  it('para otra persona: solo su nombre, nunca el de la clienta del proyecto', () => {
    const otra = textoCotizacion(cotizacion(doc, { para: 'Lucía', unitario: 1, cantidad: 1, abono: 0, entrega: '', conIva: false, hoy: '' }), t)
    expect(otra).toContain('Lucía')
    expect(otra).not.toContain('Marta')
  })
})

describe('lista de compras', () => {
  const doc = ficha()
  const c = armarCosteo(doc, tabla, undefined, '2026-12-06')
  const [primera] = Object.keys(c.precios)
  c.precios[primera!] = { ...c.precios[primera!]!, proveedor: 'Telas El Hueco' }
  const e = escandallo(doc, c)
  const grupos = listaCompras(e, c, prendasDe(doc), 'Sin proveedor')

  it('agrupa por proveedor, con "sin proveedor" al final, y multiplica por las prendas del lote', () => {
    expect(prendasDe(doc)).toBe(5)
    expect(grupos.at(-1)?.proveedor).toBe('Sin proveedor')
    expect(grupos.map((g) => g.proveedor)).toContain('Telas El Hueco')
    const tela = e.telas[0]!
    const comprada = grupos.flatMap((g) => g.lineas).find((x) => x.nombre === tela.nombre)!
    expect(comprada.cantidad).toBeGreaterThanOrEqual((tela.cantidad ?? 0) * 5)
    expect(comprada.cantidad).toBeLessThan((tela.cantidad ?? 0) * 5 + 0.1 + 1e-9)
    for (const g of grupos) expect(g.total).toBeCloseTo(g.lineas.reduce((s, x) => s + (x.total ?? 0), 0), 6)
  })

  it('el hilo se compra en conos enteros', () => {
    const hilos = grupos.flatMap((g) => g.lineas).filter((x) => /hil/i.test(x.nombre))
    expect(hilos.length).toBeGreaterThan(0)
    for (const h of hilos) expect(h.unidad === 'cono' ? Number.isInteger(h.cantidad) : true).toBe(true)
  })

  it('el pedido por WhatsApp no lleva datos de la clienta', () => {
    const texto = textoCompras(grupos[0]!, doc, t)
    expect(texto).toContain('VB-007')
    expect(texto).not.toMatch(/Marta|731|1013/)
  })
})

describe('orden de corte', () => {
  const doc = ficha()
  const hoja = ordenCorte(doc, { entrega: '2026-12-20', hoy: '2026-12-06', tizada: { largoM: 1.234, anchoCm: 150, prendas: 2, aprovechamiento: 0.81, material: 'Tela principal' } })

  it('cantidades por talla (sin las vacías), lista de corte, tela y tizada', () => {
    const titulos = hoja.blocks.map((b) => b.title)
    expect(titulos[0]).toBe('Cantidades por talla')
    expect(hoja.blocks[0]!.rows).toEqual([['S', 2], ['M', 3]])
    expect(titulos).toContain('Lista de corte (por prenda)')
    expect(titulos.some((x) => x.startsWith('Tizada'))).toBe(true)
    expect(hoja.meta).toContainEqual(['Entrega', '20 de diciembre de 2026'])
  })

  it('sin cantidades en la curva: las tallas van con la casilla vacía y sin total', () => {
    const d = ficha()
    d.tallas = [{ nombre: 'S', cantidad: null }, { nombre: 'M', cantidad: null }]
    const b = ordenCorte(d, { hoy: '2026-12-06' }).blocks[0]!
    expect(b.rows).toEqual([['S', null], ['M', null]])
    expect(b.total).toBeUndefined()
    expect(textoOrden(d, undefined, t)).toContain('Tallas S, M')
    expect(ordenCorte(d, { hoy: '2026-12-06' }).blocks.find((x) => x.title === 'Tela')?.columns.at(-1)?.header).toBe('Metros para 1 prenda')
  })

  it('ni la hoja ni el texto llevan medidas ni el nombre de la clienta', () => {
    const todo = JSON.stringify(hoja) + textoOrden(doc, '2026-12-20', t)
    expect(todo).not.toMatch(/Marta|Gómez|731|1013/)
    expect(textoOrden(doc, undefined, t)).toContain('S: 2')
  })
})
