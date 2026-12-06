// Plano compuesto (3c): dibujo base + números de las especificaciones + lupas (vistas de detalle ampliadas).
// Sale un PNG con la proporción del espacio del plano en el Excel (E7:L7, unos 5:4), así va igual a la ficha.
// `disposicion` es pura (se prueba en Node); `componerPlano` dibuja en un canvas del navegador.
import type { Croquis } from '../../shared/schemas/ficha.ts'

export const ANCHO = 1600
export const ALTO = 1280
const MARGEN = 40
const COLUMNA = 460 // columna de las lupas, a la derecha
const R_LUPA = 120
const TINTA = '#1e1b18'

export interface Caja { x: number; y: number; w: number; h: number }
export interface Disposicion { dibujo: Caja; lupas: { cx: number; cy: number; r: number; texto: Caja }[] }

/** Dónde va el dibujo (ajustado, centrado) y cada lupa con su texto (en celdas de un tercio del alto). */
export function disposicion(baseW: number, baseH: number, nLupas: number): Disposicion {
  const area = { x: MARGEN, y: MARGEN, w: ANCHO - 2 * MARGEN - (nLupas ? COLUMNA : 0), h: ALTO - 2 * MARGEN }
  const e = Math.min(area.w / baseW, area.h / baseH)
  const dibujo = { w: baseW * e, h: baseH * e, x: area.x + (area.w - baseW * e) / 2, y: area.y + (area.h - baseH * e) / 2 }
  const celda = area.h / 3
  const arriba = MARGEN + (area.h - celda * nLupas) / 2
  const cx = ANCHO - MARGEN - COLUMNA / 2
  const lupas = Array.from({ length: nLupas }, (_, i) => {
    const y = arriba + celda * i
    return { cx, cy: y + 12 + R_LUPA, r: R_LUPA, texto: { x: ANCHO - MARGEN - COLUMNA + 16, y: y + 2 * R_LUPA + 34, w: COLUMNA - 32, h: celda - 2 * R_LUPA - 44 } }
  })
  return { dibujo, lupas }
}

/** Parte el texto en renglones que caben en `ancho`; el último se corta con "…" si no alcanza. */
function renglones(ctx: CanvasRenderingContext2D, texto: string, ancho: number, max: number): string[] {
  const out: string[] = []
  let linea = ''
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const prueba = linea ? `${linea} ${palabra}` : palabra
    if (ctx.measureText(prueba).width <= ancho || !linea) linea = prueba
    else {
      out.push(linea)
      linea = palabra
    }
  }
  if (linea) out.push(linea)
  if (out.length <= max) return out
  const cortadas = out.slice(0, max)
  cortadas[max - 1] = `${cortadas[max - 1]}…`
  return cortadas
}

/** Etiqueta redonda (número o letra) en tinta sobre blanco. */
function chapa(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, texto: string, relleno = '#fff', color = TINTA) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = relleno
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = TINTA
  ctx.stroke()
  ctx.fillStyle = color
  ctx.font = `600 ${Math.round(r * 1.1)}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(texto, x, y + 1)
}

/** Arma el PNG. `nSpecs`: los números que ya no tienen especificación no se dibujan. */
export async function componerPlano(base: Blob, croquis: Croquis, nSpecs: number): Promise<Blob> {
  const img = await createImageBitmap(base)
  const { dibujo: d, lupas } = disposicion(img.width, img.height, croquis.lupas.length)
  const canvas = document.createElement('canvas')
  canvas.width = ANCHO
  canvas.height = ALTO
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('sin canvas')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, ANCHO, ALTO)
  ctx.drawImage(img, d.x, d.y, d.w, d.h)
  const P = (x: number, y: number) => [d.x + x * d.w, d.y + y * d.h] as const
  const lado = Math.min(d.w, d.h)

  croquis.lupas.forEach((l, i) => {
    const L = lupas[i]
    if (!L) return
    const [x, y] = P(l.x, l.y)
    const rr = l.r * lado
    // La zona marcada en el dibujo.
    ctx.setLineDash([10, 7])
    ctx.lineWidth = 3
    ctx.strokeStyle = TINTA
    ctx.beginPath()
    ctx.arc(x, y, rr, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    chapa(ctx, x + rr * 0.72, y - rr * 0.72, 20, l.letra, TINTA, '#fff')
    // La vista ampliada: el mismo trozo de la imagen original, recortado en círculo.
    const px = img.width / d.w
    const src = rr * px
    ctx.save()
    ctx.beginPath()
    ctx.arc(L.cx, L.cy, L.r, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.clip()
    ctx.drawImage(img, l.x * img.width - src, l.y * img.height - src, 2 * src, 2 * src, L.cx - L.r, L.cy - L.r, 2 * L.r, 2 * L.r)
    ctx.restore()
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(L.cx, L.cy, L.r, 0, Math.PI * 2)
    ctx.stroke()
    chapa(ctx, L.cx - L.r * 0.74, L.cy - L.r * 0.74, 26, l.letra, TINTA, '#fff')
    ctx.fillStyle = TINTA
    ctx.font = '24px sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    renglones(ctx, l.texto, L.texto.w, Math.max(1, Math.floor(L.texto.h / 29))).forEach((r, k) => ctx.fillText(r, L.texto.x, L.texto.y + k * 29))
  })

  for (const c of croquis.callouts) {
    if (c.n > nSpecs) continue
    const [x, y] = P(c.x, c.y)
    const [lx, ly] = P(c.lx, c.ly)
    ctx.lineWidth = 2
    ctx.strokeStyle = TINTA
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(lx, ly)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, 6, 0, Math.PI * 2)
    ctx.fillStyle = TINTA
    ctx.fill()
    chapa(ctx, lx, ly, 22, String(c.n))
  }
  img.close()
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw new Error('no se pudo codificar')
  return blob
}
