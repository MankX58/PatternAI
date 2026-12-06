// Cotizar y compartir (4f): cotización para la clienta, lista de compras por proveedor y orden de corte para el
// satélite. Puro (se prueba en Node). Los textos para WhatsApp llevan solo lo de esta ficha: nunca medidas, y de
// clientas solo el nombre que la usuaria escribe en "Para".
import type { Costeo } from '../../shared/schemas/costos.ts'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import type { Escandallo, Linea } from '../costos/escandallo.ts'
import type { Block, ExtraSheet } from '../lib/xlsx-patch/extra-sheets.ts'

type T = (k: string, o?: Record<string, unknown>) => string

const entero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 })
export const plata = (n: number) => `$ ${entero.format(Math.round(n))}`
export const fechaLarga = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : iso

/** Prendas del lote: la suma de la curva de tallas (al menos 1). */
export const prendasDe = (doc: FichaDoc) => Math.max(1, doc.tallas.reduce((s, x) => s + (x.cantidad ?? 0), 0))

/** Enlace de WhatsApp con el texto listo: abre la app y la usuaria elige a quién y lo envía. La app no manda nada. */
export const enlaceWhatsApp = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`

export interface OpcionesCotizacion {
  /** Para quién (lo escribe la usuaria; por defecto, la clienta del proyecto). */
  para: string
  unitario: number
  cantidad: number
  abono: number
  /** Fecha de entrega, AAAA-MM-DD. */
  entrega: string
  /** El precio ya trae el IVA. */
  conIva: boolean
  hoy: string
}

export interface Cotizacion extends OpcionesCotizacion {
  numero: string
  marca: string
  responsable: string
  prenda: string
  descripcion: string
  total: number
  saldo: number
}

export function cotizacion(doc: FichaDoc, o: OpcionesCotizacion): Cotizacion {
  const cantidad = Math.max(1, Math.round(o.cantidad))
  const unitario = Math.max(0, Math.round(o.unitario))
  const total = unitario * cantidad
  const abono = Math.min(total, Math.max(0, Math.round(o.abono)))
  return {
    ...o,
    para: o.para.trim().slice(0, 80),
    cantidad,
    unitario,
    abono,
    total,
    saldo: total - abono,
    numero: doc.meta.ficha,
    marca: doc.meta.marca,
    responsable: doc.meta.responsable,
    prenda: doc.origen?.nombre || doc.meta.tipoPrenda,
    descripcion: doc.meta.descripcion,
  }
}

/** Texto de la cotización para WhatsApp. */
export function textoCotizacion(c: Cotizacion, t: T): string {
  return [
    c.para ? t('compartir.wa.saludo', { nombre: c.para }) : t('compartir.wa.saludoSinNombre'),
    t('compartir.wa.cotizacion', { prenda: c.prenda }),
    '',
    t('compartir.wa.cantidad', { n: c.cantidad }),
    t(c.conIva ? 'compartir.wa.unitarioIva' : 'compartir.wa.unitario', { valor: plata(c.unitario) }),
    t('compartir.wa.total', { valor: plata(c.total) }),
    t('compartir.wa.abono', { valor: plata(c.abono) }),
    t('compartir.wa.saldo', { valor: plata(c.saldo) }),
    t('compartir.wa.entrega', { fecha: fechaLarga(c.entrega) }),
    '',
    [c.marca, c.responsable].filter((x) => x.trim()).join(', '),
  ].join('\n').trim()
}

export interface Compra { nombre: string; cantidad: number | null; unidad: string; total: number | null }
export interface GrupoCompras { proveedor: string; lineas: Compra[]; total: number }

/**
 * Lo que hay que comprar para el lote, agrupado por proveedor (el de la ficha o el de Mis costos). Telas y avíos por
 * metro se redondean hacia arriba a 0,1 m; lo que va por unidad, a la unidad; el hilo, a conos enteros si se sabe
 * cuántos metros trae el cono.
 */
export function listaCompras(e: Escandallo, c: Costeo, prendas: number, sinProveedor: string): GrupoCompras[] {
  const grupos = new Map<string, GrupoCompras>()
  const arriba = (n: number, paso: number) => Math.ceil(n / paso - 1e-9) * paso
  const poner = (l: Linea, compra: Compra) => {
    const p = l.proveedor?.trim() || c.precios[l.clave]?.proveedor?.trim() || sinProveedor
    const g = grupos.get(p) ?? { proveedor: p, lineas: [], total: 0 }
    g.lineas.push(compra)
    g.total += compra.total ?? 0
    grupos.set(p, g)
  }
  for (const l of [...e.telas, ...e.avios]) {
    if (l.cantidad === null) {
      poner(l, { nombre: l.nombre, cantidad: null, unidad: l.unidad, total: null })
      continue
    }
    const cantidad = l.unidad === 'u' ? Math.ceil(l.cantidad * prendas - 1e-9) : Math.round(arriba(l.cantidad * prendas, 0.1) * 10) / 10
    poner(l, { nombre: l.nombre, cantidad, unidad: l.unidad, total: l.precio === null ? null : cantidad * l.precio })
  }
  for (const l of e.hilos) {
    const metros = (l.cantidad ?? 0) * prendas
    const porCono = c.precios[l.clave]?.metros
    const conos = porCono ? Math.max(1, Math.ceil(metros / porCono)) : null
    const valorCono = c.precios[l.clave]?.valor ?? null
    poner(l, conos !== null ? { nombre: l.nombre, cantidad: conos, unidad: 'cono', total: valorCono === null ? null : conos * valorCono } : { nombre: l.nombre, cantidad: Math.ceil(metros), unidad: 'm', total: l.total === null ? null : l.total * prendas })
  }
  // Las que tienen proveedor primero (por nombre); "sin proveedor" al final.
  return [...grupos.values()].sort((a, b) => Number(a.proveedor === sinProveedor) - Number(b.proveedor === sinProveedor) || a.proveedor.localeCompare(b.proveedor, 'es'))
}

export const cantidadTexto = (x: Compra, t: T) =>
  x.cantidad === null ? t('compartir.segunMolde') : t(`compartir.unidad.${x.unidad}`, { count: x.cantidad, n: decimal.format(x.cantidad), defaultValue: `${decimal.format(x.cantidad)} ${x.unidad}` })

/** Pedido a un proveedor, para WhatsApp. */
export function textoCompras(g: GrupoCompras, doc: FichaDoc, t: T): string {
  return [
    t('compartir.wa.pedido', { ficha: doc.meta.ficha || doc.meta.tipoPrenda }),
    '',
    ...g.lineas.map((x) => `- ${x.nombre}: ${cantidadTexto(x, t)}`),
    '',
    [doc.meta.marca, doc.meta.responsable].filter((x) => x.trim()).join(', '),
  ].join('\n').trim()
}

export interface TizadaOrden { largoM: number; anchoCm: number; prendas: number; aprovechamiento: number; material: string }

/** Orden de corte para el satélite: cantidades por talla, lista de corte y tela. Va al PDF como las hojas de la ficha. */
export function ordenCorte(doc: FichaDoc, o: { entrega?: string; tizada?: TizadaOrden; hoy: string }): ExtraSheet {
  // Sin cantidades en la curva, las tallas van con la casilla vacía (para escribirla a mano).
  const nombradas = doc.tallas.filter((x) => x.nombre.trim() && x.cantidad !== 0)
  const conCantidad = nombradas.some((x) => x.cantidad)
  const prendas = prendasDe(doc)
  const blocks: Block[] = [
    {
      title: 'Cantidades por talla',
      columns: [{ header: 'Talla' }, { header: 'Prendas', kind: 'number' }],
      rows: nombradas.length ? nombradas.map((x) => [x.nombre, x.cantidad]) : [[doc.origen?.talla ?? '-', 1]],
      ...((conCantidad || !nombradas.length) && { total: { label: 'Total', kind: 'number' as const } }),
    },
  ]
  if (doc.corte?.length)
    blocks.push({
      title: 'Lista de corte (por prenda)',
      columns: [{ header: 'Pieza' }, { header: 'Tela' }, { header: 'Cómo se corta' }, { header: 'Cantidad', kind: 'number' }],
      rows: doc.corte.map((c) => [c.pieza, c.material, c.como, c.cantidad]),
    })
  if (doc.consumo?.length)
    blocks.push({
      title: 'Tela',
      columns: [{ header: 'Tela' }, { header: 'Ancho (cm)', kind: 'number' }, { header: 'Metros por prenda', kind: 'number' }, { header: `Metros para ${prendas} ${prendas === 1 ? 'prenda' : 'prendas'}`, kind: 'number' }],
      rows: doc.consumo.map((c) => [c.material, c.anchoCm, c.metros, Math.round(c.metros * prendas * 10) / 10]),
    })
  if (o.tizada)
    blocks.push({
      title: 'Tizada (una prenda de cada talla, en la página siguiente)',
      columns: [{ header: 'Tela' }, { header: 'Ancho (cm)', kind: 'number' }, { header: 'Largo (m)', kind: 'number' }, { header: 'Prendas', kind: 'number' }, { header: 'Aprovechamiento (%)', kind: 'number' }],
      rows: [[o.tizada.material, o.tizada.anchoCm, Math.round(o.tizada.largoM * 100) / 100, o.tizada.prendas, Math.round(o.tizada.aprovechamiento * 100)]],
      widths: [20, 12, 12, 10, 18],
    })
  return {
    name: 'Orden de corte',
    title: 'ORDEN DE CORTE',
    meta: [
      ['Ficha', [doc.meta.ficha, doc.origen?.nombre || doc.meta.tipoPrenda].filter(Boolean).join(', ')],
      ['Marca', doc.meta.marca],
      ['Fecha', fechaLarga(o.hoy)],
      ...(o.entrega ? [['Entrega', fechaLarga(o.entrega)] as [string, string]] : []),
    ],
    widths: [24, 22, 40, 10, 12],
    blocks,
  }
}

/** Texto para el satélite por WhatsApp (el PDF de la orden se adjunta aparte). */
export function textoOrden(doc: FichaDoc, entrega: string | undefined, t: T): string {
  const nombradas = doc.tallas.filter((x) => x.nombre.trim() && x.cantidad !== 0)
  const conCantidad = nombradas.some((x) => x.cantidad)
  const lineas = conCantidad
    ? [...nombradas.filter((x) => x.cantidad).map((x) => `- ${t('compartir.wa.talla', { talla: x.nombre, n: x.cantidad })}`), t('compartir.wa.totalPrendas', { count: prendasDe(doc) })]
    : nombradas.length ? [t('compartir.wa.tallas', { tallas: nombradas.map((x) => x.nombre).join(', ') })] : [`- ${t('compartir.wa.prendas', { count: 1 })}`]
  return [
    t('compartir.wa.orden', { ficha: doc.meta.ficha || doc.meta.tipoPrenda, prenda: doc.origen?.nombre || doc.meta.tipoPrenda }),
    '',
    ...lineas,
    ...(entrega ? [t('compartir.wa.entrega', { fecha: fechaLarga(entrega) })] : []),
    '',
    t('compartir.wa.adjunto'),
  ].join('\n').trim()
}
