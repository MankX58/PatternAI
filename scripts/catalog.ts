// Pipeline del catálogo (PLAN.md §6): FreeSewing → normalizar → enriquecer en español → miniaturas → presets.json
// + coverage-report.md. Idempotente: cada preset lleva un hash de su contenido y solo se reescribe lo que cambió.
// Uso: npm run catalog            (escribe)
//      npm run catalog -- --check (falla si lo versionado no coincide con lo que generaría)
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { designs } from '@freesewing/collection'
import { cisFemaleAdult34, cisMaleAdult38 } from '@freesewing/models'
import { DISENOS, MEDIDAS, TIPOS, type Enriquecimiento } from '../catalog/es.ts'
import { PLANOS } from '../src/planos/index.ts'
import VestidoBano from '../src/molde/propios/vestido-bano-enterizo.ts'
import FaldaCreador from '../src/molde/propios/falda-creador.ts'
import VestidoCreador from '../src/molde/propios/vestido-creador.ts'

const EXCLUIDOS = new Set(['library']) // no es una prenda: partes reutilizables para otros diseños
const OUT_JSON = 'src/catalog/presets.json'
const OUT_REPORT = 'coverage-report.md'
const OUT_DISENOS = 'src/molde/disenos.gen.ts'
const OUT_IA = 'shared/catalogo-ia.gen.ts'
const OUT_OPCIONES = 'catalog/i18n-es/_opciones.json'
// Valores de listas que ningún diseño traduce (vienen de diseños base).
const OPCIONES_EXTRA: Record<string, { t: string }> = {
  'pocketBibStyle.pentagon': { t: 'Pentágono' },
  'pocketBibStyle.hexagon': { t: 'Hexágono' },
  'pocketBibStyle.curvedBottom': { t: 'Fondo curvo' },
  'pocketBibStyle.rectangle': { t: 'Rectángulo' },
  'secondaryBustDart.none': { t: 'Ninguna' },
  'length.underbust': { t: 'Bajo busto' },
  'length.waist': { t: 'Cintura' },
  'length.hips': { t: 'Cadera' },
  'length.seat': { t: 'Glúteo' },
  'length.knee': { t: 'Rodilla' },
  'length.floor': { t: 'Al piso' },
}
const thumbPath = (slug: string) => `public/catalog/${slug}.svg`
const planoPath = (slug: string) => `public/catalog/planos/${slug}.svg`

interface About {
  id: string
  name: string
  description: string
  design: string | string[]
  difficulty: number
  tags?: string[]
  techniques?: string[]
  version: string
}

interface DesignClass {
  new (settings: object): { draft(): { render(): string } }
  patternConfig?: { measurements?: string[]; optionalMeasurements?: string[]; options?: Record<string, unknown> }
}

export interface Preset extends Enriquecimiento {
  slug: string
  nombreOriginal: string
  dificultad: number
  tags: string[]
  tecnicas: string[]
  medidas: string[]
  medidasOpcionales: string[]
  opciones: number
  /** Hay dibujo plano (frente y espalda) en public/catalog/planos/<slug>.svg; lo genera `npm run planos`. */
  plano: boolean
  /** Plano propio que cambia con las opciones (src/planos/). */
  parametrico: boolean
  /** Hay molde para dibujar: los de FreeSewing y los propios (src/molde/propios/<slug>.ts). */
  molde: boolean
  license: 'MIT'
  author: string
  source_url: string
  attribution: string
  origen: { paquete: string; version: string }
  hash: string
}

/** SVG liviano para la miniatura: solo los contornos de las piezas, sin textos, estilos ni ids. */
export function miniatura(svg: string): string {
  const vb = /viewBox="([^"]+)"/.exec(svg)?.[1]
  const start = svg.indexOf('<g id="fs-container">')
  if (!vb || start < 0) throw new Error('SVG de FreeSewing inesperado')
  const body = svg
    .slice(start, svg.lastIndexOf('</svg>'))
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<text[\s\S]*?<\/text>/g, '')
    .replace(/<path[^>]*class="[^"]*hidden[^"]*"[^>]*\/>/g, '')
    .replace(/\s(id|class)="[^"]*"/g, '')
    .replace(/-?\d+\.\d{2,}/g, (n) => String(Math.round(Number(n) * 10) / 10))
    .replace(/\s*\n\s*/g, '')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><style>path,circle,ellipse,rect{fill:none;stroke:#1e1b18;stroke-width:1.5;vector-effect:non-scaling-stroke}</style>${body}</svg>\n`
}

const hashOf = (o: unknown) => createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 12)

/** Diseños propios: su molde (FreeSewing v4) y su plano paramétrico (src/planos/index.ts). */
const PROPIOS = [
  {
    diseno: VestidoBano,
    slug: 'vestido-bano-enterizo',
    nombre: 'Vestido de baño enterizo clásico',
    tipo: 'vestido-de-bano',
    publico: 'mujer',
    tela: 'punto',
    descripcion: 'Vestido de baño de una pieza, con tirantes o halter, sin mangas. Escote, tirantes, espalda y pierna se eligen y cambian el plano y el molde.',
    sinonimos: ['vestido de baño', 'traje de baño', 'enterizo de baño', 'bañador', 'malla', 'ropa de baño'],
    dificultad: 3,
  },
  {
    diseno: FaldaCreador,
    slug: 'falda-creador',
    nombre: 'Falda a tu medida',
    tipo: 'falda',
    publico: 'mujer',
    tela: 'plana',
    descripcion: 'Falda que se arma eligiendo estilo (recta, lápiz, en A, evasé, semicircular, circular, con prenses o con godets), largo, cintura, cierre y bolsillos. El plano y el molde cambian con cada opción.',
    sinonimos: ['falda', 'falda recta', 'falda lápiz', 'falda en a', 'falda evasé', 'falda circular', 'falda plisada', 'falda de prenses', 'falda godet', 'enagua'],
    dificultad: 2,
  },
  {
    diseno: VestidoCreador,
    slug: 'vestido-creador',
    nombre: 'Vestido a tu medida',
    tipo: 'vestido',
    publico: 'mujer',
    tela: 'plana',
    descripcion: 'Vestido de cuerpo con pinzas y falda, armado eligiendo escote, manga, unión en la cintura o corte imperio, falda, largo, cierre y bolsillos. El plano y el molde cambian con cada opción.',
    sinonimos: ['vestido', 'traje', 'vestido de fiesta', 'vestido casual', 'vestido imperio', 'vestido con manga', 'vestido circular', 'batola'],
    dificultad: 3,
  },
] as const

export function buildCatalog(): { presets: Preset[]; thumbs: Map<string, string>; planos: Map<string, string> } {
  const all = designs as unknown as Record<string, DesignClass>
  const faltan = Object.keys(all).filter((id) => !EXCLUIDOS.has(id) && !DISENOS[id])
  if (faltan.length) throw new Error(`Diseños sin enriquecimiento en catalog/es.ts: ${faltan.join(', ')}`)
  const sobran = Object.keys(DISENOS).filter((id) => !all[id])
  if (sobran.length) throw new Error(`catalog/es.ts menciona diseños que no existen: ${sobran.join(', ')}`)

  const measurements = { ...cisMaleAdult38, ...cisFemaleAdult34 }
  const presets: Preset[] = []
  const thumbs = new Map<string, string>()
  const planos = new Map<string, string>()
  for (const [slug, es] of Object.entries(DISENOS)) {
    const D = all[slug] as DesignClass
    const about = JSON.parse(readFileSync(`node_modules/@freesewing/${slug}/about.json`, 'utf8')) as About
    const author = Array.isArray(about.design) ? about.design.join(', ') : about.design
    for (const m of [...(D.patternConfig?.measurements ?? []), ...(D.patternConfig?.optionalMeasurements ?? [])]) {
      if (!MEDIDAS[m]) throw new Error(`Medida sin nombre en español: ${m} (${slug})`)
    }
    const base = {
      slug,
      ...es,
      nombreOriginal: about.name,
      dificultad: about.difficulty,
      tags: about.tags ?? [],
      tecnicas: about.techniques ?? [],
      medidas: D.patternConfig?.measurements ?? [],
      medidasOpcionales: D.patternConfig?.optionalMeasurements ?? [],
      opciones: Object.keys(D.patternConfig?.options ?? {}).length,
      plano: existsSync(planoPath(slug)),
      parametrico: false,
      molde: true,
      license: 'MIT' as const,
      author,
      source_url: `https://freesewing.eu/designs/${slug}/`,
      attribution: `Basado en "${about.name}" de ${author}, FreeSewing (licencia MIT).`,
      origen: { paquete: `@freesewing/${slug}`, version: about.version },
    }
    presets.push({ ...base, hash: hashOf(base) })
    thumbs.set(slug, miniatura(new D({ measurements, options: es.ajustes ?? {}, sa: 0, complete: false, paperless: false }).draft().render()))
  }
  // Presets propios (ConfeccIA, MIT): cubren huecos de FreeSewing, con plano paramétrico y molde propio.
  for (const { diseno, ...p } of PROPIOS) {
    const config = (diseno as DesignClass).patternConfig ?? {}
    const pl = PLANOS[p.slug]
    if (!pl) throw new Error(`Diseño propio sin plano: ${p.slug}`)
    const propio = {
      slug: p.slug,
      nombre: p.nombre,
      tipo: p.tipo,
      publico: p.publico,
      tela: p.tela,
      descripcion: p.descripcion,
      sinonimos: [...p.sinonimos],
      nombreOriginal: p.nombre,
      dificultad: p.dificultad,
      tags: [],
      tecnicas: [],
      medidas: config.measurements ?? [],
      medidasOpcionales: config.optionalMeasurements ?? [],
      opciones: Object.keys(config.options ?? pl.opciones).length,
      plano: true,
      parametrico: true,
      molde: true,
      license: 'MIT' as const,
      author: 'ConfeccIA',
      source_url: `https://github.com/MankX58/PatternAI/blob/main/src/molde/propios/${p.slug}.ts`,
      attribution: 'Diseño propio de ConfeccIA (licencia MIT).',
      origen: { paquete: 'confeccia', version: '1' },
    } satisfies Omit<Preset, 'hash'>
    presets.push({ ...propio, hash: hashOf(propio) })
    const { svg } = pl.dibujar(pl.porDefecto)
    thumbs.set(p.slug, svg)
    planos.set(p.slug, svg)
  }
  presets.sort((a, b) => TIPOS.indexOf(a.tipo) - TIPOS.indexOf(b.tipo) || a.nombre.localeCompare(b.nombre, 'es'))
  return { presets, thumbs, planos }
}

export function coverageReport(presets: Preset[]): string {
  const nombres = (JSON.parse(readFileSync('src/i18n/es-CO/app.json', 'utf8')) as { catalogo: { tipo: Record<string, string> } }).catalogo.tipo
  const filas = TIPOS.map((t) => {
    const ps = presets.filter((p) => p.tipo === t)
    return `| ${nombres[t] ?? t} | ${ps.length} | ${ps.map((p) => p.slug).join(', ') || '—'} |`
  })
  const huecos = TIPOS.filter((t) => presets.filter((p) => p.tipo === t).length < 2)
  return [
    '# Cobertura del catálogo',
    '',
    `Generado por \`npm run catalog\` desde FreeSewing ${presets[0]?.origen.version ?? ''}. ${presets.length} presets.`,
    '',
    '| Tipo de prenda | Presets | Diseños |',
    '|---|---|---|',
    ...filas,
    '',
    '## Huecos (menos de 2 presets)',
    '',
    ...huecos.map((t) => `- ${nombres[t] ?? t}`),
    '',
    '**Vestido de baño enterizo clásico** (tirantes, escote, sin mangas): FreeSewing no tiene ninguno. Hay un preset propio (`vestido-bano-enterizo`) con plano paramétrico, especificaciones y molde propio (FreeSewing v4, MIT). Onyx es un enterizo tipo surf con manga ranglan; Bee es solo el top de un bikini y no hay panty de bikini. Es el hueco más importante para el formato de referencia.',
    '',
    '**Faldas y vestidos a medida (4d):** dos creadores propios (`falda-creador`, `vestido-creador`) arman el molde y el plano con las opciones que se eligen (estilo, largo, escote, manga, cintura, cierre, bolsillos).',
    '',
    'También son débiles, aunque tengan 2 o más: bebé e infantil (no hay tallas de niño), uniformes y dotación (ninguno), maternidad (ninguno) y tallas grandes (el motor ajusta por medidas, pero no hay presets curados).',
    '',
    'Se cubren en la 2c con plantillas por tipo de prenda y combinando moldes base (cuerpo + falda, manga, cuello).',
    '',
  ].join('\n')
}

/** Import dinámico por diseño: cada molde se baja solo cuando se abre (lo usa el Web Worker). */
function cargadores(presets: Preset[]): string {
  const conMolde = presets.filter((p) => p.molde).sort((a, b) => a.slug.localeCompare(b.slug))
  return [
    '// Generado por `npm run catalog`. No editar a mano.',
    'export const DISENOS: Record<string, () => Promise<Record<string, unknown>>> = {',
    ...conMolde.map((p) => (p.origen.paquete === 'confeccia' ? `  '${p.slug}': () => import('./propios/${p.slug}.ts'),` : `  ${p.slug}: () => import('@freesewing/${p.slug}'),`)),
    '}',
    '',
  ].join('\n')
}

/** Lo que el servidor le da a Gemini para elegir el diseño más parecido a una foto (3d): solo slug, nombre y tipo. */
function catalogoIa(presets: Preset[]): string {
  const filas = [...presets].sort((a, b) => a.slug.localeCompare(b.slug)).map((p) => `  { slug: ${JSON.stringify(p.slug)}, nombre: ${JSON.stringify(p.nombre)}, tipo: ${JSON.stringify(p.tipo)} },`)
  return ['// Generado por `npm run catalog`. No editar a mano.', 'export const CATALOGO_IA = [', ...filas, '] as const', ''].join('\n')
}

/** Todas las opciones traducidas en un solo diccionario: muchas se heredan de un diseño base (Aaron usa las de Brian). */
function opcionesComunes(presets: Preset[]): string {
  const todas: Record<string, { t: string; d?: string }> = { ...OPCIONES_EXTRA }
  for (const p of presets.filter((x) => !x.parametrico).sort((a, b) => a.slug.localeCompare(b.slug))) {
    const es = JSON.parse(readFileSync(`catalog/i18n-es/${p.slug}.json`, 'utf8')) as { o?: Record<string, { t: string; d?: string }> }
    for (const [k, v] of Object.entries(es.o ?? {})) todas[k] ??= v
  }
  return JSON.stringify(Object.fromEntries(Object.entries(todas).sort(([a], [b]) => a.localeCompare(b))), null, 1) + '\n'
}

function main() {
  const check = process.argv.includes('--check')
  const { presets, thumbs, planos } = buildCatalog()
  const outputs = new Map<string, string>([
    [OUT_JSON, JSON.stringify(presets, null, 2) + '\n'],
    [OUT_REPORT, coverageReport(presets)],
    [OUT_DISENOS, cargadores(presets)],
    [OUT_OPCIONES, opcionesComunes(presets)],
    [OUT_IA, catalogoIa(presets)],
    ...[...thumbs].map(([slug, svg]) => [thumbPath(slug), svg] as [string, string]),
    ...[...planos].map(([slug, svg]) => [planoPath(slug), svg] as [string, string]),
  ])
  const prev = existsSync(OUT_JSON) ? new Map((JSON.parse(readFileSync(OUT_JSON, 'utf8')) as Preset[]).map((p) => [p.slug, p.hash])) : new Map<string, string>()
  const nuevos = presets.filter((p) => !prev.has(p.slug)).length
  const cambiados = presets.filter((p) => prev.has(p.slug) && prev.get(p.slug) !== p.hash).length
  // Sin \r: en Windows git puede dejar CRLF en la copia de trabajo y no es un cambio real.
  const distintos = [...outputs].filter(([path, text]) => !existsSync(path) || readFileSync(path, 'utf8').replace(/\r\n/g, '\n') !== text).map(([p]) => p)

  if (check) {
    if (distintos.length) {
      console.error(`El catálogo versionado está desactualizado (${distintos.length} archivos). Corre npm run catalog.\n` + distintos.slice(0, 10).join('\n'))
      process.exit(1)
    }
    console.log(`Catálogo al día: ${presets.length} presets.`)
    return
  }
  for (const path of distintos) writeFileSync(path, outputs.get(path) ?? '')
  console.log(`${presets.length} presets: ${nuevos} nuevos, ${cambiados} cambiados, ${presets.length - nuevos - cambiados} iguales. ${distintos.length} archivos escritos.`)
}

if (process.argv[1]?.endsWith('catalog.ts')) main()
