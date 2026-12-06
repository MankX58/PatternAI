// Escandallo determinista (3g): costo de una prenda desde la ficha (consumo, avíos, operaciones, procesos) y la foto
// de precios del día (`costeo`). Nada sale de la IA. Puro: lo usan el editor, el Excel del servidor y los tests.
import type { Costeo, MisCostos, Puntada, TablaCostos } from '../../shared/schemas/costos.ts'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'

/** Puntadas de aguja (hilo en cono); las de fileteadora, recubridora y collarín gastan sobre todo hilaza en los loopers. */
const DE_AGUJA = new Set<string>(['301', '304', '401'])
// ponytail: todo el hilo de una puntada de looper se cobra como hilaza; separar aguja y looper si el costo del hilo pesa.
const hiloDe = (p: Puntada) => (DE_AGUJA.has(p) ? 'hilo-poliester' : 'hilaza')
const maquinaDe = (m: string) => `maquina-${m}`

export const claveTela = (c: NonNullable<FichaDoc['consumo']>[number]) => c.precio ?? `tela:${c.material}`
export const claveAvio = (a: NonNullable<FichaDoc['avios']>[number]) => a.precio ?? `avio:${a.nombre}`
export const claveProceso = (p: NonNullable<FichaDoc['procesos']>[number]) => p.precio ?? `proceso:${p.nombre}`

/** Pone una tela de la tabla en un consumo: con otro ancho, los metros se ajustan para cubrir la misma área. */
export function ponerTela(x: NonNullable<FichaDoc['consumo']>[number], tela: { id: string; anchoCm?: number } | undefined) {
  x.precio = tela ? tela.id : null
  if (tela?.anchoCm && tela.anchoCm !== x.anchoCm) {
    x.metros = Math.max(0.05, Math.round(((x.metros * x.anchoCm) / tela.anchoCm) * 100) / 100)
    x.anchoCm = tela.anchoCm
  }
}

/** Costo de un minuto pagado: salario con la carga del empleador (y su clase de ARL) ÷ minutos del mes. */
export function costoMinuto(tabla: TablaCostos, mc?: Partial<MisCostos>): number {
  const n = tabla.nomina
  const carga = (mc?.empleador === 'exonerado' ? n.cargaExonerado : n.cargaNoExonerado).valor
  const arl = (n.arl.valor[(mc?.arl ?? 1) - 1] ?? 0) - (n.arl.valor[0] ?? 0)
  return ((mc?.salario ?? n.salarioMinimo.valor) * (1 + carga + arl)) / (n.horasMes.valor * 60)
}

/** Claves de precio que usa la ficha. */
function claves(doc: FichaDoc): string[] {
  const k = new Set<string>()
  for (const c of doc.consumo ?? []) k.add(claveTela(c))
  for (const a of doc.avios ?? []) k.add(claveAvio(a))
  for (const p of doc.procesos ?? []) k.add(claveProceso(p))
  for (const o of doc.operaciones ?? []) {
    if (o.puntada && o.largoCm) k.add(hiloDe(o.puntada))
    k.add(maquinaDe(o.maquina))
  }
  return [...k]
}

/**
 * Foto de precios y parámetros del día. Precio de cada clave: el que la usuaria puso en esta ficha (se conserva),
 * el de Mis costos, o la mediana de la tabla; si no hay ninguno, null (lo pone la marca).
 */
export function armarCosteo(doc: FichaDoc, tabla: TablaCostos, mc: Partial<MisCostos> | undefined, hoy: string, previo = doc.costeo): Costeo {
  const items = new Map(tabla.items.map((i) => [i.id, i]))
  const precios: Costeo['precios'] = {}
  for (const k of claves(doc)) {
    const i = items.get(k)
    if (k.startsWith('maquina-') && !i) continue
    const extra = { ...(i?.metrosPorUnidad && { metros: i.metrosPorUnidad }), ...(i?.vidaUtilAnios && { vida: i.vidaUtilAnios }) }
    const antes = previo?.precios[k]
    const propio = mc?.precios?.[k]
    if (antes?.origen === 'usuaria') precios[k] = { ...antes, ...extra }
    else if (propio) precios[k] = { valor: propio.valor, origen: 'marca', ...(propio.proveedor && { proveedor: propio.proveedor }), ...extra }
    else precios[k] = { valor: i?.mediana ?? null, origen: 'tabla', ...(i?.proveedor && { proveedor: i.proveedor }), ...extra }
  }
  const fijos = [mc?.arriendo, mc?.servicios, mc?.otros].filter((v): v is number => typeof v === 'number')
  return {
    fecha: hoy,
    tabla: tabla.id,
    precios,
    parametros: {
      confeccion: mc?.confeccion ?? 'nomina',
      minuto: Math.round(costoMinuto(tabla, mc) * 100) / 100,
      eficiencia: mc?.eficiencia ?? 0.8,
      minutosMes: tabla.nomina.horasMes.valor * 60,
      operarias: mc?.operarias ?? 1,
      fijosMes: fijos.length ? fijos.reduce((a, b) => a + b, 0) : null,
      gastosGenerales: tabla.gastosGenerales.valor,
      merma: tabla.mermaTela.valor,
      desperdicioHilo: tabla.hilo.desperdicio.valor,
      factoresHilo: Object.fromEntries(Object.entries(tabla.hilo.factores).map(([p, v]) => [p, v.valor])) as Costeo['parametros']['factoresHilo'],
      mayorista: mc?.mayorista ?? tabla.precioVenta.mayorista.valor,
      detal: mc?.detal ?? tabla.precioVenta.detal.valor,
      iva: tabla.precioVenta.iva.valor,
    },
    satelite: previo?.satelite ?? null,
    corteMinutos: previo?.corteMinutos ?? null,
  }
}

/** Agrega a la foto los precios de lo que la ficha ganó después (otra tela, un avío): sin tocar lo ya costeado. */
export function completarCosteo(doc: FichaDoc, tabla: TablaCostos, mc: Partial<MisCostos> | undefined, c: Costeo): Costeo {
  const nuevo = armarCosteo(doc, tabla, mc, c.fecha, undefined).precios
  // Las máquinas sin precio en la tabla nunca entran: sin algo que agregar se devuelve la misma foto (el editor no se repite).
  const agregar = Object.entries(nuevo).filter(([k]) => !(k in c.precios))
  return agregar.length ? { ...c, precios: { ...c.precios, ...Object.fromEntries(agregar) } } : c
}

export interface Linea {
  clave: string
  nombre: string
  /** En la unidad del precio (m, u, cono…); null = falta la cantidad. */
  cantidad: number | null
  unidad: string
  precio: number | null
  total: number | null
  proveedor?: string
}

export interface Escandallo {
  telas: Linea[]
  avios: Linea[]
  hilos: Linea[]
  procesos: Linea[]
  confeccion: { minutos: number; efectivos: number; valor: number | null; corte: number | null }
  cif: { gastos: number | null; depreciacion: number; valor: number }
  subtotal: { telas: number; avios: number; hilos: number; procesos: number; confeccion: number; cif: number }
  costo: number
  /** Lo que no entra en el costo porque falta precio, cantidad o minutos. */
  faltan: string[]
  precio: { mayorista: number; detal: number; mayoristaIva: number; detalIva: number }
  /** Prendas al mes para cubrir los gastos fijos (con la nómina) vendiendo al por mayor; null sin gastos del mes. */
  equilibrio: { fijos: number; margen: number; prendas: number | null } | null
  lote: { prendas: number; costo: number } | null
}

const suma = (l: { total: number | null }[]) => l.reduce((s, x) => s + (x.total ?? 0), 0)
const por = (a: number | null, b: number | null) => (a === null || b === null ? null : a * b)

export function escandallo(doc: FichaDoc, c: Costeo): Escandallo {
  const p = c.parametros
  const faltan: string[] = []
  const precio = (k: string) => c.precios[k]
  const linea = (clave: string, nombre: string, cantidad: number | null, unidad: string): Linea => {
    const pr = precio(clave)
    const l = { clave, nombre, cantidad, unidad, precio: pr?.valor ?? null, total: por(cantidad, pr?.valor ?? null), ...(pr?.proveedor && { proveedor: pr.proveedor }) }
    if (l.total === null) faltan.push(nombre)
    return l
  }

  const telas = (doc.consumo ?? []).map((t) => linea(claveTela(t), t.material, t.metros * (1 + p.merma), 'm'))
  const ops = doc.operaciones ?? []
  const avios = (doc.avios ?? []).map((a) => {
    const medido = a.cantidad === null && a.largoDe ? ops.find((o) => o.operacion === a.largoDe)?.largoCm : undefined
    const cant = a.cantidad !== null ? (a.unidad === 'cm' ? a.cantidad / 100 : a.cantidad) : medido ? (medido * (a.tension ?? 1)) / 100 : null
    return linea(claveAvio(a), a.nombre, cant, a.unidad === 'un' ? 'u' : 'm')
  })
  const procesos = (doc.procesos ?? []).map((x) => linea(claveProceso(x), x.nombre, x.cantidad, 'u'))

  // Hilo: largo de costura × factor de la puntada × (1 + desperdicio), agrupado por hilo; se cobra por metro.
  const metrosHilo = new Map<string, number>()
  for (const o of ops) {
    const f = o.puntada && p.factoresHilo[o.puntada]
    if (!o.puntada || !f || !o.largoCm) continue
    const k = hiloDe(o.puntada)
    metrosHilo.set(k, (metrosHilo.get(k) ?? 0) + (o.largoCm / 100) * f * (1 + p.desperdicioHilo))
  }
  const hilos = [...metrosHilo].map(([k, m]) => {
    const pr = precio(k)
    const porMetro = pr?.valor != null && pr.metros ? pr.valor / pr.metros : null
    const l: Linea = { clave: k, nombre: k === 'hilaza' ? 'Hilaza' : 'Hilo de poliéster', cantidad: m, unidad: 'm', precio: porMetro, total: por(m, porMetro), ...(pr?.proveedor && { proveedor: pr.proveedor }) }
    if (l.total === null) faltan.push(l.nombre)
    return l
  })

  const minutos = ops.reduce((s, o) => s + (o.minutos ?? 0), 0)
  if (ops.some((o) => o.minutos === undefined)) faltan.push('Minutos de confección')
  const efectivos = minutos / p.eficiencia
  const valor = p.confeccion === 'satelite' ? c.satelite : efectivos * p.minuto
  if (valor === null) faltan.push('Precio del taller satélite')
  const corte = c.corteMinutos === null ? null : (c.corteMinutos / p.eficiencia) * p.minuto
  if (corte === null) faltan.push('Corte')
  const confeccion = { minutos, efectivos, valor, corte }
  const manoObra = (valor ?? 0) + (corte ?? 0)

  // CIF: gastos del mes repartidos por minuto producido, o gastos generales en %; más la depreciación de las máquinas.
  const gastos = p.fijosMes !== null ? (p.fijosMes * efectivos) / (p.operarias * p.minutosMes) : valor === null ? null : manoObra * p.gastosGenerales
  let depreciacion = 0
  for (const o of ops) {
    const m = precio(maquinaDe(o.maquina))
    if (m?.valor && m.vida && o.minutos) depreciacion += (m.valor / (m.vida * 12 * p.minutosMes)) * (o.minutos / p.eficiencia)
  }
  const cif = { gastos, depreciacion, valor: (gastos ?? 0) + depreciacion }

  const subtotal = { telas: suma(telas), avios: suma(avios), hilos: suma(hilos), procesos: suma(procesos), confeccion: manoObra, cif: cif.valor }
  const costo = Object.values(subtotal).reduce((a, b) => a + b, 0)
  const mayorista = costo * p.mayorista
  const detal = costo * p.detal

  let equilibrio: Escandallo['equilibrio'] = null
  if (p.fijosMes !== null) {
    const nomina = p.confeccion === 'nomina' ? p.operarias * p.minuto * p.minutosMes : 0
    const variable = subtotal.telas + subtotal.avios + subtotal.hilos + subtotal.procesos + (p.confeccion === 'satelite' ? (valor ?? 0) : 0) + depreciacion
    const margen = mayorista - variable
    const fijos = p.fijosMes + nomina
    equilibrio = { fijos, margen, prendas: margen > 0 ? Math.ceil(fijos / margen) : null }
  }
  const prendas = doc.tallas.reduce((s, t) => s + (t.cantidad ?? 0), 0)

  return {
    telas,
    avios,
    hilos,
    procesos,
    confeccion,
    cif,
    subtotal,
    costo,
    faltan,
    precio: { mayorista, detal, mayoristaIva: mayorista * (1 + p.iva), detalIva: detal * (1 + p.iva) },
    equilibrio,
    lote: prendas > 0 ? { prendas, costo: costo * prendas } : null,
  }
}
