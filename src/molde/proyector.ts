// Modo proyector (4b): el molde o la tizada proyectados a tamaño real sobre la mesa de corte.
// Puro: prepara el SVG (fondo negro, líneas claras de grosor fijo en pantalla, una pieza o todo) y guarda la
// calibración de cada proyector en el navegador.

export interface Caja { x: number; y: number; ancho: number; alto: number }

/** px de pantalla por mm sobre la mesa, si nada se calibró: el de una pantalla estándar (96 ppp). */
export const PX_MM = 96 / 25.4
const CLAVE = 'confeccia:proyector'

/**
 * El SVG para proyectar: sin rellenos ni fondo, trazos y textos en un color claro y con un grosor en px de pantalla
 * (no cambia con la escala), y el `viewBox` en la caja pedida (una pieza) o en todo el dibujo.
 */
export function svgParaProyector(svg: string, o: { grosor: number; color?: string; caja?: Caja }): { svg: string; caja: Caja } {
  const vb = /viewBox="([-\d.e\s]+)"/.exec(svg)?.[1]?.trim().split(/\s+/).map(Number) ?? []
  const [x = 0, y = 0, ancho = 0, alto = 0] = vb
  const caja = o.caja ?? { x, y, ancho, alto }
  const color = o.color ?? '#ffffff'
  const css = `svg{background:none!important}*{fill:none!important}`
    + `path,line,circle,rect,polyline,polygon,ellipse{stroke:${color}!important;stroke-width:${o.grosor}px!important;vector-effect:non-scaling-stroke}`
    + `.sa{stroke-dasharray:10 6}text,tspan{fill:${color}!important;stroke:none!important}`
  const conEstilo = svg.includes('</style>') ? svg.replace('</style>', `${css}</style>`) : svg.replace(/(<svg\b[^>]*>)/, `$1<style>${css}</style>`)
  const out = conEstilo.replace(/<svg\b[^>]*>/, (tag) =>
    tag
      .replace(/\swidth="[^"]*"/, ` width="${caja.ancho}mm"`)
      .replace(/\sheight="[^"]*"/, ` height="${caja.alto}mm"`)
      .replace(/viewBox="[^"]*"/, `viewBox="${caja.x} ${caja.y} ${caja.ancho} ${caja.alto}"`),
  )
  return { svg: out, caja }
}

export interface Calibracion { actual: string; perfiles: Record<string, number> }

/** Ajusta la escala con lo que midió el cuadro de 10 cm sobre la mesa: si midió 9,6 cm, hay que agrandar 100/96. */
export const recalibrar = (pxMm: number, medidoCm: number) => (medidoCm > 0 ? (pxMm * 10) / medidoCm : pxMm)

export function leerCalibracion(almacen: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Calibracion {
  try {
    const c = JSON.parse(almacen?.getItem(CLAVE) ?? '') as Calibracion
    if (c && typeof c.actual === 'string' && typeof c.perfiles === 'object' && Object.values(c.perfiles).every((v) => typeof v === 'number' && v > 0 && v < 100)) return c
  } catch {
    // Sin calibración guardada (o dañada): se empieza de nuevo.
  }
  return { actual: '', perfiles: {} }
}

export function guardarCalibracion(c: Calibracion, almacen: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try {
    almacen?.setItem(CLAVE, JSON.stringify(c))
  } catch {
    // Navegador sin almacenamiento: la calibración dura lo que dure la página.
  }
}
