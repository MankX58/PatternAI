// Motor del molde: dibuja un diseño de FreeSewing v4 con medidas, opciones y margen de costura,
// y deja el SVG listo para mostrar (textos en español, estilo propio, sin depender de su React).
// Es código puro: lo usa el Web Worker (worker.ts) y los tests en Node.

export type TipoOpcion = 'pct' | 'deg' | 'count' | 'bool' | 'list' | 'mm'
export type ValorOpcion = number | boolean | string

export interface OpcionMeta {
  nombre: string
  grupo: string
  tipo: TipoOpcion
  dflt: ValorOpcion
  min?: number
  max?: number
  lista?: string[]
  /** Textos en español (de la traducción del diseño o de su diseño base). */
  titulo: string
  ayuda?: string
  etiquetas?: Record<string, string>
}

export interface Ajustes {
  /** Medidas en mm, como las usa FreeSewing. */
  measurements: Record<string, number>
  options: Record<string, ValorOpcion>
  /** Margen de costura en mm; 0 = sin margen. */
  sa: number
  /** Varias tallas superpuestas (escalado): la primera es la principal. Con menos de 2 se dibuja una sola. */
  tallas?: { nombre: string; medidas: Record<string, number> }[]
}

/** Color de cada talla superpuesta, en el orden de `Ajustes.tallas` (la principal en tinta). */
export const COLORES_TALLAS = ['#1e1b18', '#a3342c', '#2f5f8a', '#2f6f5e', '#8a6d3b', '#7a3d8a', '#c26a1b', '#4d7c0f']

export interface Resultado {
  svg: string
  /** Tamaño real del molde en mm. */
  ancho: number
  alto: number
  errores: string[]
  /** Opciones que aplican con estos ajustes, con su grupo (las demás se ocultan). */
  opciones: OpcionMeta[]
  /** Cada pieza (stack de FreeSewing) con su caja en mm dentro del molde, para imprimirla entera. */
  piezas: Pieza[]
  /** Lista de corte de cada pieza, sacada del propio molde (cutlist de FreeSewing). */
  corte: Corte[]
}

export interface Corte {
  /** id del grupo de la pieza en el SVG (el de `Pieza`). */
  id?: string
  pieza: string
  materiales: { material: string; cantidad: number; espejo: boolean; doblez: boolean; sesgo: boolean }[]
  /** Lleva línea de hilo marcada en el molde. */
  hilo: boolean
  /** Ángulo del hilo en el molde (90 o 270 = vertical); sin él, la pieza se puede girar. */
  grano?: number
}

type CutlistFS = Record<string, {
  materials?: Record<string, { cut?: number; identical?: boolean; onBias?: boolean; onFold?: boolean | number }[]>
  cutOnFold?: unknown
  grain?: number
}>

export interface Pieza {
  /** id del grupo <g> de la pieza en el SVG. */
  id: string
  nombre: string
  x: number
  y: number
  ancho: number
  alto: number
}

/** Textos del diseño (en.json de FreeSewing o su traducción en catalog/i18n-es). */
export interface TextosDiseno {
  t?: string
  d?: string
  p?: Record<string, string>
  s?: Record<string, string>
  o?: Record<string, { t: string; d?: string }>
}

export interface Diccionario {
  es: TextosDiseno
  en: TextosDiseno
  anotaciones: Record<string, string>
  piezas: Record<string, string>
  /** Opciones traducidas de todos los diseños (catalog/i18n-es/_opciones.json). */
  opciones: Record<string, { t: string; d?: string }>
}

type ConfigOpcion = {
  pct?: number
  deg?: number
  count?: number
  bool?: boolean
  list?: string[]
  mm?: number
  dflt?: ValorOpcion
  min?: number
  max?: number
  menu?: string | false | ((settings: object, merged: Record<string, ValorOpcion>) => string | false)
}

export interface Disenho {
  new (settings: object): {
    draft(): { render(): string }
    stacks?: Record<string, { topLeft?: { x: number; y: number }; width?: number; height?: number }>
    setStores?: { logs: { error: unknown[] }; cutlist?: CutlistFS }[]
    store: { logs: { error: unknown[] } }
  }
  patternConfig: { options?: Record<string, unknown>; measurements?: string[]; optionalMeasurements?: string[] }
}

export const legible = (k: string) => k.replace(/([A-Z])/g, ' $1').toLowerCase()

const tipoDe = (o: ConfigOpcion): TipoOpcion | undefined =>
  o.pct !== undefined ? 'pct' : o.deg !== undefined ? 'deg' : o.count !== undefined ? 'count' : o.bool !== undefined ? 'bool' : o.list ? 'list' : o.mm !== undefined ? 'mm' : undefined

/** Valor por defecto de cada opción, en las unidades que espera `settings.options` (pct como fracción). */
export function porDefecto(D: Disenho): Record<string, ValorOpcion> {
  const r: Record<string, ValorOpcion> = {}
  for (const [k, v] of Object.entries(D.patternConfig.options ?? {})) {
    if (typeof v !== 'object' || v === null) continue
    const o = v as ConfigOpcion
    const t = tipoDe(o)
    if (t === 'pct') r[k] = (o.pct ?? 0) / 100
    else if (t === 'list') r[k] = o.dflt ?? o.list?.[0] ?? ''
    else if (t) r[k] = o[t] as ValorOpcion
  }
  return r
}

/** Opciones que la usuaria puede tocar con estos ajustes (FreeSewing decide el menú con una función a veces). */
export function opcionesVisibles(D: Disenho, ajustes: Ajustes, dic?: Diccionario): OpcionMeta[] {
  const txt = (k: string) => dic?.es.o?.[k] ?? dic?.opciones[k] ?? dic?.en.o?.[k]
  const merged = { ...porDefecto(D), ...ajustes.options }
  const out: OpcionMeta[] = []
  for (const [nombre, v] of Object.entries(D.patternConfig.options ?? {})) {
    if (typeof v !== 'object' || v === null) continue
    const o = v as ConfigOpcion
    const tipo = tipoDe(o)
    let menu: string | false | undefined
    try {
      menu = typeof o.menu === 'function' ? o.menu(ajustes, merged) : o.menu
    } catch {
      menu = false
    }
    if (!tipo || !menu) continue
    const dflt = tipo === 'pct' ? (o.pct ?? 0) / 100 : tipo === 'list' ? (o.dflt ?? o.list?.[0] ?? '') : (o[tipo] as ValorOpcion)
    out.push({
      nombre,
      grupo: menu.split('.')[0] ?? menu,
      tipo,
      dflt,
      ...(o.min !== undefined && { min: tipo === 'pct' ? o.min / 100 : o.min }),
      ...(o.max !== undefined && { max: tipo === 'pct' ? o.max / 100 : o.max }),
      ...(o.list && { lista: o.list, etiquetas: Object.fromEntries(o.list.map((x) => [x, txt(`${nombre}.${x}`)?.t ?? legible(x)])) }),
      titulo: txt(nombre)?.t ?? legible(nombre),
      ...(txt(nombre)?.d && { ayuda: txt(nombre)?.d }),
    })
  }
  return out
}

// Estilo del molde: tinta sobre papel, como el resto de la app. Clases de FreeSewing v4.
const CSS = `
svg{background:#fff;color:#1e1b18}
path,circle{fill:none;stroke:#1e1b18;stroke-width:0.6;stroke-linecap:round;stroke-linejoin:round}
.fabric{stroke:#1e1b18;stroke-width:0.7}
.lining{stroke:#2f6f5e;stroke-width:0.7}
.interfacing,.canvas{stroke:#8a6d3b;stroke-width:0.6}
.contrast{stroke:#a3342c;stroke-width:0.6}
.mark,.stroke-mark{stroke:#2f5f8a}
.note{stroke:#6b6560}
.sa{stroke:#1e1b18;stroke-width:0.4;stroke-dasharray:3 1.5}
.help{stroke:#9a948c;stroke-width:0.3;stroke-dasharray:1 1}
.dashed{stroke-dasharray:2 1.2}.dotted{stroke-dasharray:0.4 1.2}.lashed{stroke-dasharray:6 1 0.5 1}
.stroke-sm{stroke-width:0.4}.stroke-lg,.stroke-l{stroke-width:1}
.hidden,.no-full,.imperial{display:none}
.no-stroke{stroke:none}
.fill-current,.fill-note{fill:currentColor}.fill-mark{fill:#2f5f8a}.fill-contrast{fill:#a3342c}.fill-lining{fill:#2f6f5e}.fill-fabric{fill:#1e1b18}.fill-canvas{fill:#8a6d3b}.fill-bg{fill:#fff}
text{font-family:'Atkinson Hyperlegible Next',Arial,sans-serif;font-size:5px;fill:#1e1b18;stroke:none}
.text-xs{font-size:3px}.text-sm,.text-s{font-size:4px}.text-md{font-size:5px}.text-lg{font-size:7px}.text-xl{font-size:9px}.text-4xl{font-size:16px}
.center{text-anchor:middle}.right{text-anchor:end}.left{text-anchor:start}
.font-bold,.bold{font-weight:700}
.scalebox .fabric{stroke-width:0.5}
`

const DIAS = /^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, .*\d{4} $/

/** Reemplaza las claves de texto de FreeSewing (`onyx:front`, `plugin-annotations:cut`) por su texto en español. */
export function traducirSvg(svg: string, slug: string, dic: Diccionario): string {
  const texto = (ns: string, k: string): string => {
    if (ns === 'plugin-annotations') return dic.anotaciones[`${ns}:${k}`] ?? dic.anotaciones[`${ns}:${k.charAt(0).toLowerCase()}${k.slice(1)}`] ?? k
    if (ns !== slug) return dic.piezas[k] ?? k // clave de un diseño base (simone usa `simon:`)
    return (
      dic.es.p?.[k] ?? dic.es.s?.[k] ?? dic.piezas[k] ?? dic.en.p?.[k] ?? dic.en.s?.[k] ??
      legible(k) // última opción: la clave legible
    )
  }
  return svg.replace(/<tspan([^>]*)>([^<]*)<\/tspan>/g, (_, attrs: string, t: string) => {
    let s = t
    if (DIAS.test(s)) s = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) + ' '
    else if (s.includes('( ephemeral )')) s = s.replace(' ( ephemeral )', '') // sin cuenta de FreeSewing: no aplica
    // Claves sueltas sin espacio de nombres (`foldHere`, `collarStand`): se buscan como las del diseño.
    // El título de cada pieza lleva su nombre corto en inglés (`front`, `side`).
    else if (/^[a-z]+$/.test(s.trim()) && (dic.es.p?.[s.trim()] ?? dic.piezas[s.trim()])) s = texto(slug, s.trim())
    // A veces van rellenas con &#160; (texto a lo largo de una línea).
    else if (/(^|[\s;])[a-z]+[A-Z_][A-Za-z_]*(?=[\s&]|$)/.test(s)) s = s.replace(/(^|[\s;])([a-z]+[A-Z_][A-Za-z_]*)(?=[\s&]|$)/g, (_, a: string, k: string) => a + texto(slug, k))
    else if (/[a-z-]+:[A-Za-z0-9.]+/.test(s)) {
      s = s.replace(/([a-z][a-z-]*):([A-Za-z0-9.]+)/g, (m, ns: string, k: string) => (ns === 'http' || ns === 'https' ? m : texto(ns, k)))
      // Listas de corte: "Cortar,2,en espejo,de,tela principal," → con espacios.
      if (s.includes(',')) s = s.split(',').filter(Boolean).join(' ')
    }
    return `<tspan${attrs}>${s.replace(/&(?![#\w]+;)/g, '&amp;').replace(/</g, '&lt;')}</tspan>`
  })
}

/**
 * FreeSewing superpone las tallas como grupos `part` repetidos dentro de cada pieza (stack), en el orden
 * principal → resto. Se marca cada grupo con `talla-N` para darle su color.
 */
export function colorearTallas(svg: string, n: number): string {
  let pieza = ''
  let i = 0
  const marcado = svg.replace(/<g id="([^"]*?)-part-[^"]*"\s+class="sample-[^"]*"/g, (m, stack: string) => {
    if (stack !== pieza) [pieza, i] = [stack, 0]
    return m.replace(/class="([^"]*)"/, `class="$1 talla-${i++ % n}"`)
  })
  const css = COLORES_TALLAS.slice(0, n).map((c, k) => `.talla-${k} path:not(.sa){stroke:${c}}`).join('')
  return marcado.replace('</style>', `${css}</style>`)
}

export function dibujar(D: Disenho, slug: string, ajustes: Ajustes, dic: Diccionario): Resultado {
  const { tallas, ...settings } = ajustes
  const varias = tallas && tallas.length > 1
  const pattern = new D({
    ...settings,
    complete: true,
    paperless: false,
    units: 'metric',
    ...(varias && { sample: { type: 'models', models: Object.fromEntries(tallas.map((t) => [t.nombre, t.medidas])), focus: tallas[0]?.nombre } }),
  }) as InstanceType<Disenho> & { sample(): { render(): string } }
  let svg = (varias ? pattern.sample() : pattern.draft()).render()
  const errores = (pattern.setStores?.[0]?.logs.error ?? pattern.store.logs.error).map(String)
  const ancho = Number(/width="([\d.]+)mm"/.exec(svg)?.[1] ?? 0)
  const alto = Number(/height="([\d.]+)mm"/.exec(svg)?.[1] ?? 0)
  svg = traducirSvg(svg.replace(/<style[^>]*>[\s\S]*?<\/style>/, `<style>${CSS}</style>`), slug, dic).replace(/xml:lang="en"/, 'xml:lang="es"')
  if (varias) svg = colorearTallas(svg, tallas.length)
  const piezas = piezasDe(svg, pattern.stacks ?? {}, slug, dic)
  return { svg, ancho, alto, errores, opciones: opcionesVisibles(D, ajustes, dic), piezas, corte: corteDe(piezas, pattern.setStores?.[0]?.cutlist ?? {}, dic) }
}

/** Para cada pieza a la vista: cuántas cortar y de qué tela, si van en espejo, al doblez o al sesgo. */
function corteDe(piezas: Pieza[], cutlist: CutlistFS, dic: Diccionario): Corte[] {
  const material = (k: string) => dic.anotaciones[`plugin-annotations:${k}`] ?? legible(k).toLowerCase()
  return piezas.flatMap((p) => {
    const c = cutlist[p.id.replace(/^.*?stack-/, '')]
    if (!c?.materials) return []
    return [{
      id: p.id,
      pieza: p.nombre,
      materiales: Object.entries(c.materials).flatMap(([k, lista]) =>
        lista.map((m) => ({
          material: material(k),
          cantidad: m.cut ?? 1,
          espejo: !m.identical && (m.cut ?? 1) % 2 === 0,
          doblez: Boolean(m.onFold) || Boolean(c.cutOnFold),
          sesgo: Boolean(m.onBias),
        })),
      ),
      hilo: c.grain !== undefined,
      ...(c.grain !== undefined && { grano: c.grain }),
    }]
  })
}

/** La caja de cada pieza: su tamaño sale de FreeSewing y su posición, del translate del grupo en el SVG. */
function piezasDe(svg: string, stacks: NonNullable<InstanceType<Disenho>['stacks']>, slug: string, dic: Diccionario): Pieza[] {
  const piezas: Pieza[] = []
  for (const [, id, nombre, tx, ty] of svg.matchAll(/<g id="([^"]*?stack-([\w.-]+?))"\s+transform="translate\(([-\d.e]+),\s*([-\d.e]+)\)"/g)) {
    const s = stacks[nombre ?? '']
    if (!id || id.includes('-part-') || !s?.topLeft || !s.width || !s.height) continue
    const clave = (nombre ?? '').split('.').slice(1).join('.')
    piezas.push({
      id,
      nombre: dic.es.p?.[clave] ?? dic.piezas[clave] ?? dic.en.p?.[clave] ?? legible(clave),
      x: s.topLeft.x + Number(tx),
      y: s.topLeft.y + Number(ty),
      ancho: s.width,
      alto: s.height,
    })
  }
  return piezas
}
