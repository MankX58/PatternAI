// "Crear ficha desde este preset" (2h): arma la ficha completa sin escribir nada a mano.
// Puro (se prueba en Node): recibe el preset, su plantilla de tipo de prenda, los datos de la marca y el molde ya dibujado.
// Cada parte anota su procedencia; los cálculos son deterministas (nada sale de un LLM).
import type { AjusteMolde } from '../../shared/schemas/ajustes.ts'
import type { Croquis, FichaDoc, Procedencia } from '../../shared/schemas/ficha.ts'
import type { Marca } from '../../shared/schemas/marca.ts'
import type { Plantilla } from '../../shared/schemas/plantilla.ts'
import type { Preset } from '../catalog/buscar.ts'
import type { Corte, Pieza, ValorOpcion } from '../molde/motor.ts'
import type { Callout } from '../planos/vestido-bano.ts'
import { escalaTalla, escalarLargos } from './operaciones.ts'

type T = (clave: string, opciones?: Record<string, unknown>) => string

export interface Entrada {
  preset: Preset
  plantilla: Plantilla
  marca: Marca
  /** Talla del molde (XS–3XL). */
  talla: string
  linea?: 'dama' | 'caballero'
  /** Medidas propias en mm, si la usuaria cambió las de la talla (datos personales). */
  medidas?: Record<string, number>
  /** La clienta de esas medidas (4c). */
  clienta?: { id: string; nombre: string }
  /** Ajustes de la prueba sobre el molde (4e). */
  ajustes?: AjusteMolde[]
  opciones: Record<string, ValorOpcion>
  /** Especificaciones numeradas del plano paramétrico (si el preset lo tiene). */
  callouts?: Callout[]
  /** Los números de esas especificaciones sobre el plano (`Plano.croquis`). */
  croquis?: Croquis
  /** Opciones elegidas en palabras ("Escote: Corazón"), para la descripción. */
  detalles?: string[]
  /** Molde dibujado en la talla y con las opciones de arriba. */
  molde?: { corte: Corte[]; piezas: Pieza[] }
  /** Fecha de hoy, AAAA-MM-DD. */
  hoy: string
  t: T
}

/** Fracción de la tela que se aprovecha al tender las piezas (el resto es desperdicio entre piezas). */
export const APROVECHAMIENTO = 0.85

const corta = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * Metros de cada tela: área de las cajas de las piezas × cantidad (× 2 si van al doblez, porque la tela va doblada)
 * ÷ ancho de la tela ÷ aprovechamiento, redondeado hacia arriba a 5 cm. El ancho sale de la plantilla.
 * Es la primera estimación; la tizada (4a, pestaña Materiales) la cambia por el largo medido con el contorno real.
 */
export function consumoDesdeMolde(corte: Corte[], piezas: Pieza[], base: Plantilla['consumo'], t: T): NonNullable<FichaDoc['consumo']> {
  const area = new Map<string, number>()
  for (const c of corte) {
    const p = piezas.find((x) => x.nombre === c.pieza)
    if (!p) continue
    for (const m of c.materiales) area.set(m.material, (area.get(m.material) ?? 0) + p.ancho * p.alto * m.cantidad * (m.doblez ? 2 : 1))
  }
  const esForro = (s: string) => /forro/i.test(s)
  return [...area].map(([material, mm2]) => {
    const ref = base.find((b) => esForro(b.material) === esForro(material)) ?? base[0]
    const anchoCm = ref?.anchoCm ?? 150
    const metros = Math.ceil((mm2 / (anchoCm * 10) / 1000 / APROVECHAMIENTO) * 20) / 20
    return { material: corta(mayuscula(material), 60), anchoCm, metros: Math.min(10, Math.max(0.05, metros)), nota: t('crear.consumoNota', { pct: APROVECHAMIENTO * 100 }), ...(ref?.precio !== undefined && { precio: ref.precio }) }
  })
}

export function fichaDesdePreset(e: Entrada): FichaDoc {
  const { preset, plantilla, marca, t } = e
  const procedencia: Record<string, Procedencia> = { plano: 'preset' }
  const de = <V>(campo: string, p: Procedencia, v: V) => ((procedencia[campo] = p), v)

  const publico = t(`crear.publicoLinea.${preset.publico}`)
  const detalles = e.detalles?.length ? ` ${e.detalles.join('; ')}.` : ''
  const tipo = plantilla.id === 'generica' ? t(`catalogo.tipo.${preset.tipo}`) : plantilla.nombre

  const specs = (e.callouts ?? []).map((c) => ({ label: corta(c.titulo, 40), text: corta(c.descripcion, 300) }))
  // De la plantilla, solo las zonas que el plano no nombra ("Tirantes" ya está en "Tirantes delgados").
  const raiz = (s: string) => s.toLowerCase().slice(0, 5)
  for (const s of plantilla.specs) if (specs.length < 12 && !specs.some((x) => x.label.toLowerCase().split(/\s+/).some((w) => raiz(w) === raiz(s.label)))) specs.push(s)

  const comoCorta = (m: Corte['materiales'][number], hilo: boolean) =>
    [m.doblez && t('pasos.doblez'), m.espejo && t('pasos.espejo'), m.sesgo && t('pasos.sesgo'), !m.sesgo && hilo && t('pasos.hilo')].filter(Boolean).join(', ') || '—'

  const origen: NonNullable<FichaDoc['origen']> = {
    preset: preset.slug,
    nombre: corta(preset.nombre, 80),
    talla: e.talla,
    ...(e.linea && { linea: e.linea }),
    ...(e.medidas && Object.keys(e.medidas).length > 0 && { medidas: e.medidas, ...(e.clienta && { clienta: { id: e.clienta.id, nombre: corta(e.clienta.nombre, 80) } }) }),
    ...(e.ajustes?.length && { ajustes: e.ajustes }),
    opciones: Object.fromEntries(Object.entries(e.opciones).filter(([k, v]) => k.length <= 40 && (typeof v !== 'string' || v.length <= 40))),
  }

  return {
    meta: {
      fecha: de('meta.fecha', 'regla', e.hoy),
      responsable: de('meta.responsable', 'marca', marca.responsable),
      ficha: '',
      marca: de('meta.marca', 'marca', marca.nombre),
      linea: de('meta.linea', 'regla', plantilla.linea ? `${plantilla.linea} - ${publico}` : publico),
      coleccion: de('meta.coleccion', 'marca', marca.coleccion),
      tipoPrenda: de('meta.tipoPrenda', 'plantilla', corta(tipo, 60)),
      descripcion: de('meta.descripcion', 'regla', corta(`${preset.nombre}. ${preset.descripcion}${detalles}`, 700)),
    },
    tallas: de('tallas', 'marca', marca.tallas.map((nombre) => ({ nombre, cantidad: null }))),
    curvaColor: { color: '', cantidad: null },
    variantes: de('variantes', 'marca', [0, 1, 2].map((i) => ({ base: { color: marca.colores[i] ?? '', codigo: '', hilo: '' }, comp: { color: '', codigo: '', hilo: '' } }))),
    specs: de('specs', e.callouts?.length ? 'preset' : 'plantilla', specs),
    // Los números del plano, donde los dibuja el plano paramétrico; luego se mueven en el editor (3c).
    croquis: e.callouts?.length && e.croquis ? de('croquis', 'preset', e.croquis) : undefined,
    origen,
    corte: e.molde
      ? de('corte', 'molde', e.molde.corte.flatMap((c) => c.materiales.map((m) => ({ pieza: corta(c.pieza, 60), cantidad: m.cantidad, material: corta(m.material, 40), como: corta(comoCorta(m, c.hilo), 120) }))).slice(0, 40))
      : undefined,
    consumo: e.molde?.corte.length ? de('consumo', 'molde', consumoDesdeMolde(e.molde.corte, e.molde.piezas, plantilla.consumo, t)) : de('consumo', 'plantilla', plantilla.consumo),
    puntosMedida: de('puntosMedida', 'plantilla', plantilla.puntosMedida),
    // Los minutos son por prenda y no cambian con la talla; el largo de costura (hilo y resortes) sí.
    operaciones: de('operaciones', 'plantilla', escalarLargos(plantilla.operaciones, escalaTalla(origen))),
    avios: de('avios', 'plantilla', plantilla.avios),
    procedencia,
  }
}

/** Lo que depende del molde y de sus opciones: se recalcula al ajustar el molde del proyecto. */
const RECALCULABLES = ['meta.descripcion', 'specs', 'croquis', 'corte', 'consumo', 'operaciones'] as const

/**
 * Proyecto (2i): el molde cambió (talla, medidas u opciones). Recalcula lo que salía del molde y de las opciones,
 * salvo lo que la usuaria ya editó a mano (`usuaria`), propuso la IA desde una foto (`ia`) o se midió con la tizada
 * (`tizada`, que se vuelve a calcular desde la pestaña Materiales); el resto de la ficha queda igual.
 */
export function actualizarFicha(doc: FichaDoc, e: Omit<Entrada, 'marca' | 'hoy'>): FichaDoc {
  const marca: Marca = { nombre: doc.meta.marca || '-', responsable: '', coleccion: '', tallas: [], colores: [] }
  const nueva = fichaDesdePreset({ ...e, marca, hoy: doc.meta.fecha })
  const procedencia = { ...doc.procedencia }
  const out: FichaDoc = { ...doc, meta: { ...doc.meta }, origen: nueva.origen }
  for (const campo of RECALCULABLES) {
    if (procedencia[campo] === 'usuaria' || procedencia[campo] === 'ia' || procedencia[campo] === 'tizada') continue
    if (campo === 'meta.descripcion') out.meta.descripcion = nueva.meta.descripcion
    else if (campo === 'specs') out.specs = nueva.specs
    else if (campo === 'croquis') out.croquis = nueva.croquis && { ...nueva.croquis, lupas: doc.croquis?.lupas ?? [] }
    else if (campo === 'corte') out.corte = nueva.corte
    else if (campo === 'operaciones') out.operaciones = nueva.operaciones
    else out.consumo = nueva.consumo
    const p = nueva.procedencia?.[campo]
    if (p) procedencia[campo] = p
  }
  return { ...out, procedencia }
}
