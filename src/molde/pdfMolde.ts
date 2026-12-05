// Arma el PDF del molde en el navegador: cada página se dibuja en un canvas a 200 ppp y va al PDF como JPEG
// con el tamaño exacto de la hoja. Cada pieza sale aislada (se ocultan las demás) y recortada a su caja.
import { CUADRO_PRUEBA, MARGEN, PAPELES, etiqueta as etiquetaVecina, planificar, type Caja, type Pagina, type Papel } from './impresion.ts'
import type { Pieza } from './motor.ts'
import { pdf, type PaginaPdf } from './pdf.ts'

export interface TextosPdf {
  titulo: string
  detalles: string[]
  leyenda?: { nombre: string; color: string }[]
  prueba: string
  instrucciones: string[]
  piezas: string
  piezaEn: (nombre: string, paginas: string) => string
  piezaUnida: (nombre: string, paginas: string, filas: number, columnas: number) => string
  pagina: (n: number, total: number) => string
  escala: string
  tramo: (nombre: string, etiqueta: string) => string
  recorta: (vecina: string) => string
  pegaAqui: (vecina: string) => string
}

const TINTA = '#1e1b18'
const ROJO = '#a3342c'
const GRIS = '#8a847c'
const FUENTE = '"Atkinson Hyperlegible Next", Arial, sans-serif'

/** El molde con el viewBox recortado a `r`, rasterizado a `px` × `py`, y solo la pieza pedida a la vista. */
function recortado(svg: string, r: Caja, px: number, py: number, pieza?: Pieza): string {
  let s = svg.replace(/width="[\d.]+mm" height="[\d.]+mm" viewBox="[^"]*"/, `width="${px}" height="${py}" viewBox="${r.x} ${r.y} ${r.ancho} ${r.alto}" preserveAspectRatio="none"`)
  if (pieza) s = s.replace('</style>', `[id*="stack-"]:not([id*="-part-"]):not([id="${pieza.id}"]){display:none}</style>`)
  return s
}

async function imagen(svg: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

function lineas(ctx: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const out: string[] = []
  let l = ''
  for (const p of texto.split(' ')) {
    const prueba = l ? `${l} ${p}` : p
    if (l && ctx.measureText(prueba).width > ancho) {
      out.push(l)
      l = p
    } else l = prueba
  }
  if (l) out.push(l)
  return out
}


export async function pdfMolde(svg: string, ancho: number, alto: number, piezas: Pieza[], papel: Papel, t: TextosPdf): Promise<Blob> {
  const plan = planificar(piezas, ancho, alto, papel)
  const plotter = papel === 'plotter'
  const lado = Math.max(...plan.map((p) => Math.max(p.ancho, p.alto)))
  const ppp = plotter ? Math.min(150, (14000 * 25.4) / lado) : 200
  const k = ppp / 25.4 // px por mm
  await document.fonts.load(`12px ${FUENTE}`).catch(() => undefined)
  const canvas = document.createElement('canvas')
  const c2d = canvas.getContext('2d')
  if (!c2d) throw new Error('canvas')
  const ctx: CanvasRenderingContext2D = c2d

  const total = plan.length + (plotter ? 0 : 1)
  const n0 = plotter ? 1 : 2 // número de la primera página del molde
  const letra = (mm: number, peso = 400) => { ctx.font = `${peso} ${mm * k}px ${FUENTE}` }
  const texto = (s: string, x: number, y: number, mm: number, o: { peso?: number; color?: string; alinear?: CanvasTextAlign; base?: CanvasTextBaseline } = {}) => {
    letra(mm, o.peso)
    ctx.fillStyle = o.color ?? TINTA
    ctx.textAlign = o.alinear ?? 'left'
    ctx.textBaseline = o.base ?? 'alphabetic'
    ctx.fillText(s, x * k, y * k)
  }
  /** Párrafo con ajuste de línea; devuelve la y siguiente. */
  const parrafo = (s: string, x: number, y: number, anchoMm: number, mm: number, peso = 400) => {
    letra(mm, peso)
    for (const l of lineas(ctx, s, anchoMm * k)) {
      texto(l, x, y, mm, { peso })
      y += mm * 1.4
    }
    return y
  }
  const empezar = (w: number, h: number) => {
    canvas.width = Math.round(w * k)
    canvas.height = Math.round(h * k)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  const cuadroPrueba = (x: number, y: number) => {
    ctx.strokeStyle = TINTA
    ctx.lineWidth = 0.3 * k
    ctx.setLineDash([])
    ctx.strokeRect(x * k, y * k, CUADRO_PRUEBA * k, CUADRO_PRUEBA * k)
    letra(3.2, 700)
    const ls = lineas(ctx, t.prueba, (CUADRO_PRUEBA - 6) * k)
    ls.forEach((l, i) => texto(l, x + CUADRO_PRUEBA / 2, y + CUADRO_PRUEBA / 2 + (i - (ls.length - 1) / 2) * 4.4, 3.2, { peso: 700, alinear: 'center', base: 'middle' }))
  }
  const leyenda = (x: number, y: number) => {
    let lx = x
    for (const l of t.leyenda ?? []) {
      ctx.fillStyle = l.color
      ctx.fillRect(lx * k, (y - 2.5) * k, 8 * k, 2.5 * k)
      texto(l.nombre, lx + 10, y, 3.5, { peso: 700 })
      lx += 22
    }
  }
  const salida: PaginaPdf[] = []
  const guardar = async (w: number, h: number) => {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92))
    if (!blob) throw new Error('jpeg')
    salida.push({ ancho: w, alto: h, jpeg: new Uint8Array(await blob.arrayBuffer()), px: canvas.width, py: canvas.height })
  }

  // Portada (en plotter, el título y el cuadro de prueba van en la cabecera de la misma hoja).
  if (!plotter) {
    const p = PAPELES[papel]
    const util = p.ancho - 2 * MARGEN
    empezar(p.ancho, p.alto)
    let y = MARGEN + 8
    y = parrafo(t.titulo, MARGEN, y, util, 7, 700) + 1
    for (const d of t.detalles) y = parrafo(d, MARGEN, y, util, 3.6)
    if (t.leyenda?.length) {
      leyenda(MARGEN, y + 2)
      y += 6
    }
    cuadroPrueba(MARGEN, y + 2)
    y += CUADRO_PRUEBA + 9
    t.instrucciones.forEach((s, i) => { y = parrafo(`${i + 1}. ${s}`, MARGEN, y, util, 3.6) + 0.8 })
    y = parrafo(t.piezas, MARGEN, y + 4, util, 4.4, 700) + 0.5
    for (const linea of indice(plan, n0, t)) y = parrafo(linea, MARGEN + 2, y, util - 2, 3.6)
    pie(1)
    await guardar(p.ancho, p.alto)
  }

  function pie(n: number) {
    const pagina = plotter ? undefined : n
    const h = canvas.height / k
    const w = canvas.width / k
    texto(t.escala, MARGEN, h - MARGEN / 2 + 1, 2.8, { color: GRIS })
    if (pagina) texto(t.pagina(pagina, total), w - MARGEN, h - MARGEN / 2 + 1, 2.8, { color: GRIS, alinear: 'right' })
  }

  for (const [i, pag] of plan.entries()) {
    empezar(pag.ancho, pag.alto)
    if (plotter) {
      texto(t.titulo, MARGEN, MARGEN + 8, 7, { peso: 700 })
      let y = MARGEN + 15
      for (const d of t.detalles) y = parrafo(d, MARGEN, y, pag.ancho - 3 * MARGEN - CUADRO_PRUEBA, 3.6)
      if (t.leyenda?.length) leyenda(MARGEN, y + 2)
      cuadroPrueba(pag.ancho - MARGEN - CUADRO_PRUEBA, MARGEN + 2)
    }
    for (const c of pag.colocadas) {
      const px = Math.max(1, Math.round(c.recorte.ancho * k))
      const py = Math.max(1, Math.round(c.recorte.alto * k))
      ctx.drawImage(await imagen(recortado(svg, c.recorte, px, py, c.pieza)), Math.round(c.x * k), Math.round(c.y * k), px, py)
    }
    if (pag.tramo) marcasDeUnion(pag)
    else if (!plotter) texto(pag.colocadas.map((c) => c.pieza?.nombre ?? '').join(' · '), MARGEN, MARGEN - 3, 3, { peso: 700 })
    pie(i + n0)
    await guardar(pag.ancho, pag.alto)
  }
  return new Blob([pdf(salida, t.titulo) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })

  /** Línea de corte, rombos partidos en los bordes compartidos y a qué hoja se une cada lado. */
  function marcasDeUnion(pag: Pagina) {
    const tr = pag.tramo
    if (!tr) return
    const x0 = MARGEN
    const y0 = MARGEN
    const x1 = pag.ancho - MARGEN
    const y1 = pag.alto - MARGEN
    texto(t.tramo(tr.pieza.nombre, tr.etiqueta), MARGEN, MARGEN - 3, 3, { peso: 700 })
    texto(tr.etiqueta, x0 + 3, y0 + 14, 12, { peso: 700, color: 'rgba(163,52,44,0.35)' })
    ctx.strokeStyle = GRIS
    ctx.lineWidth = 0.25 * k
    ctx.setLineDash([2 * k, 1.5 * k])
    ctx.strokeRect(x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k)
    ctx.setLineDash([])
    const rombo = (x: number, y: number, dx: number, dy: number) => {
      // Medio rombo con la base en el borde; con la hoja vecina forma el rombo entero.
      ctx.fillStyle = ROJO
      ctx.beginPath()
      if (dx) { ctx.moveTo(x * k, (y - 5) * k); ctx.lineTo((x + dx * 5) * k, y * k); ctx.lineTo(x * k, (y + 5) * k) }
      else { ctx.moveTo((x - 5) * k, y * k); ctx.lineTo(x * k, (y + dy * 5) * k); ctx.lineTo((x + 5) * k, y * k) }
      ctx.closePath()
      ctx.fill()
    }
    const mx = (x0 + x1) / 2
    const my = (y0 + y1) / 2
    const vecinas: [boolean, string, () => void][] = [
      [tr.fila > 0, etiquetaVecina(tr.fila - 1, tr.col), () => rombo(mx, y0, 0, 1)],
      [tr.col > 0, etiquetaVecina(tr.fila, tr.col - 1), () => rombo(x0, my, 1, 0)],
      [tr.fila < tr.filas - 1, etiquetaVecina(tr.fila + 1, tr.col), () => rombo(mx, y1, 0, -1)],
      [tr.col < tr.columnas - 1, etiquetaVecina(tr.fila, tr.col + 1), () => rombo(x1, my, -1, 0)],
    ]
    vecinas.forEach(([hay, v, marca], lado) => {
      if (!hay) return
      marca()
      const s = lado < 2 ? `✂ ${t.recorta(v)}` : t.pegaAqui(v)
      const o = { peso: 700, color: ROJO, alinear: 'center' as const, base: 'middle' as const }
      if (lado === 0) texto(s, mx, y0 - 3, 3, o)
      else if (lado === 2) texto(s, mx, y1 + 3, 3, o)
      else {
        ctx.save()
        ctx.translate((lado === 1 ? x0 - 4 : x1 + 4) * k, my * k)
        ctx.rotate(lado === 1 ? -Math.PI / 2 : Math.PI / 2)
        texto(s, 0, 0, 3, o)
        ctx.restore()
      }
    })
  }
}

/** Índice de la portada: en qué página está cada pieza. */
export function indice(plan: Pagina[], n0: number, t: Pick<TextosPdf, 'piezaEn' | 'piezaUnida'>): string[] {
  const por = new Map<string, { nombre: string; paginas: number[]; filas: number; columnas: number }>()
  plan.forEach((p, i) => {
    for (const c of p.colocadas) {
      if (!c.pieza) continue
      const e = por.get(c.pieza.id) ?? { nombre: c.pieza.nombre, paginas: [], filas: p.tramo?.filas ?? 1, columnas: p.tramo?.columnas ?? 1 }
      e.paginas.push(i + n0)
      por.set(c.pieza.id, e)
    }
  })
  return [...por.values()].map((e) => {
    const desde = e.paginas[0] ?? 0
    const hasta = e.paginas.at(-1) ?? desde
    return e.paginas.length > 1 ? t.piezaUnida(e.nombre, `${desde}–${hasta}`, e.filas, e.columnas) : t.piezaEn(e.nombre, String(desde))
  })
}
