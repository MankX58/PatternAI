// Ficha desde una foto o boceto de la prenda (3d). Puro (se prueba en Node).
// La foto es el dibujo base del plano. Lo que propuso la IA (y la usuaria dejó marcado) entra con procedencia `ia`
// hasta que lo acepta o lo corrige; sin IA, la ficha sale igual del diseño o de la plantilla del tipo de prenda.
import { AVIOS_SIN_PRECIO, type AnalisisFoto } from '../../shared/schemas/analisis.ts'
import type { TablaCostos } from '../../shared/schemas/costos.ts'
import { LETRAS_LUPA, type Croquis, type FichaDoc, type Procedencia } from '../../shared/schemas/ficha.ts'
import type { Marca } from '../../shared/schemas/marca.ts'
import type { Plantilla } from '../../shared/schemas/plantilla.ts'
import type { Preset } from '../catalog/buscar.ts'
import { ponerTela } from '../costos/escandallo.ts'
import { fichaDesdePreset } from './desdePreset.ts'

type T = (clave: string, opciones?: Record<string, unknown>) => string

export interface EntradaFoto {
  /** Lo que la usuaria dejó de la propuesta de la IA (null = sin IA). */
  ia: AnalisisFoto | null
  plantilla: Plantilla
  /** Diseño del catálogo más parecido, si hay: da el molde y el resto del proyecto. */
  preset?: Preset
  marca: Marca
  /** Colores de la foto (HEX sin IA); el nombre lo puso la IA (`deIa`) o es el más parecido de la tabla. */
  colores: { hex: string; nombre: string; deIa?: boolean }[]
  /** Alto / ancho de la foto. */
  aspecto: number
  hoy: string
  t: T
  /** Tabla de precios: nombre, unidad y ancho de lo que la IA eligió de las listas cerradas. */
  tabla: Pick<TablaCostos, 'items'>
}

const fijar = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, Math.round(v * 1000) / 1000))

/** Números y lupas de la IA (coordenadas 0–1000 de la foto) en el croquis (0–1; r relativo al lado menor). */
export function croquisDeIa(ia: Pick<AnalisisFoto, 'specs' | 'lupas'>, aspecto: number): Croquis {
  const callouts = ia.specs.flatMap((s, i) => {
    if (!s.punto) return []
    const [y, x] = s.punto.map((v) => fijar(v / 1000)) as [number, number]
    // El número va hacia afuera de la prenda, a la altura del punto.
    return [{ n: i + 1, x, y, lx: fijar(x < 0.5 ? x - 0.2 : x + 0.2, 0.04, 0.96), ly: y }]
  })
  const menor = Math.min(1, aspecto)
  const lupas = ia.lupas.slice(0, LETRAS_LUPA.length).map((l, i) => {
    const [y0, x0, y1, x1] = l.box_2d.map((v) => v / 1000) as [number, number, number, number]
    const r = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0) * aspecto) / 2 / menor
    return { letra: LETRAS_LUPA[i] as (typeof LETRAS_LUPA)[number], x: fijar((x0 + x1) / 2), y: fijar((y0 + y1) / 2), r: fijar(r, 0.02, 0.5), texto: l.texto }
  })
  return { callouts, lupas }
}

export function fichaDesdeFoto(e: EntradaFoto): FichaDoc {
  const { ia, plantilla, marca, t } = e
  const doc: FichaDoc = e.preset
    ? fichaDesdePreset({ preset: e.preset, plantilla, marca, talla: 'M', opciones: { ...e.preset.ajustes, ...ia?.opciones }, hoy: e.hoy, t })
    : {
        meta: {
          fecha: e.hoy,
          responsable: marca.responsable,
          ficha: '',
          marca: marca.nombre,
          linea: plantilla.linea ?? '',
          coleccion: marca.coleccion,
          tipoPrenda: plantilla.nombre,
          descripcion: '',
        },
        tallas: marca.tallas.map((nombre) => ({ nombre, cantidad: null })),
        curvaColor: { color: '', cantidad: null },
        variantes: [0, 1, 2].map((i) => ({ base: { color: marca.colores[i] ?? '', codigo: '', hilo: '' }, comp: { color: '', codigo: '', hilo: '' } })),
        specs: plantilla.specs.slice(0, 12),
        consumo: plantilla.consumo,
        puntosMedida: plantilla.puntosMedida,
        operaciones: plantilla.operaciones,
        avios: plantilla.avios,
        procedencia: {
          'meta.fecha': 'regla',
          'meta.responsable': 'marca',
          'meta.marca': 'marca',
          'meta.linea': 'plantilla',
          'meta.coleccion': 'marca',
          'meta.tipoPrenda': 'plantilla',
          tallas: 'marca',
          variantes: 'marca',
          specs: 'plantilla',
          consumo: 'plantilla',
          puntosMedida: 'plantilla',
          operaciones: 'plantilla',
          avios: 'plantilla',
        },
      }
  const procedencia: Record<string, Procedencia> = { ...doc.procedencia, plano: 'usuaria' }

  if (ia?.descripcion) {
    doc.meta.descripcion = ia.descripcion
    procedencia['meta.descripcion'] = 'ia'
  }
  if (ia?.specs.length) {
    doc.specs = ia.specs.slice(0, 12).map((s) => ({ label: s.label, text: s.text }))
    procedencia.specs = 'ia'
  }
  // La foto es de la usuaria: el molde del proyecto no la reemplaza, ni pone encima los números del plano paramétrico.
  doc.croquis = ia ? croquisDeIa({ specs: ia.specs.slice(0, 12), lupas: ia.lupas }, e.aspecto) : { callouts: [], lupas: [] }
  procedencia.croquis = ia && (doc.croquis.callouts.length || doc.croquis.lupas.length) ? 'ia' : 'usuaria'

  // Tela, avíos y procesos que la IA vio (listas cerradas, 3i). Precios y minutos no: salen de la tabla y la plantilla.
  const item = (id: string) => e.tabla.items.find((i) => i.id === id)
  const tela = ia?.tela ? item(ia.tela) : undefined
  const principal = doc.consumo?.[0]
  if (tela && principal) {
    doc.consumo = doc.consumo?.map((c) => ({ ...c }))
    const x = doc.consumo?.[0]
    if (x) {
      ponerTela(x, tela)
      x.material = tela.nombre.slice(0, 60)
      procedencia.consumo = 'ia'
    }
  }
  const avios = (ia?.avios ?? []).flatMap(({ id, cantidad }) => {
    const i = item(id)
    const nombre = (i?.nombre ?? AVIOS_SIN_PRECIO[id] ?? id).slice(0, 60)
    if (doc.avios?.some((a) => a.precio === id || a.nombre === nombre)) return []
    // Lo que se compra por metro no se adivina: queda "según el molde" hasta que la marca lo mida.
    const metro = i?.unidad === 'm'
    return [{ nombre, cantidad: metro ? null : (cantidad ?? 1), unidad: metro ? ('m' as const) : ('un' as const), precio: i ? id : null, ...(i?.unidad === 'par' && { nota: 'par' }) }]
  })
  if (avios.length) {
    doc.avios = [...(doc.avios ?? []), ...avios]
    procedencia.avios = 'ia'
  }
  if (ia?.procesos.length) {
    doc.procesos = ia.procesos.map((id) => ({ nombre: (item(id)?.nombre ?? id).slice(0, 60), cantidad: 1, precio: id }))
    procedencia.procesos = 'ia'
  }

  e.colores.slice(0, 3).forEach((c, i) => {
    const v = doc.variantes[i]
    if (v) v.base = { color: c.nombre || v.base.color, codigo: c.hex.toUpperCase(), hilo: '' }
  })
  if (e.colores.some((c) => c.deIa)) procedencia.variantes = 'ia'
  else if (e.colores.some((c) => c.nombre)) procedencia.variantes = 'regla'
  return { ...doc, procedencia }
}
