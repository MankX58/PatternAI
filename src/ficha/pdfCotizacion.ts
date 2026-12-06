// PDF de la cotización para la clienta (4f): una página con el plano, la prenda, el precio, el abono y la entrega.
// Se dibuja en un canvas a 200 ppp y va como JPEG al PDF propio de la 2d (como el PDF de la ficha).
import { pdf } from '../molde/pdf.ts'
import { fechaLarga, plata, type Cotizacion } from './compartir.ts'
import type { PapelFicha } from './pdfFicha.ts'

const PAPEL: Record<PapelFicha, { ancho: number; alto: number }> = { a4: { ancho: 210, alto: 297 }, carta: { ancho: 215.9, alto: 279.4 } }
const K = 200 / 25.4 // px por mm
const M = 16
const TINTA = '#1e1b18'
const SUAVE = '#6b635b'
const LINEA = '#b8afa5'
const FUENTE = '"Atkinson Hyperlegible Next", Arial, sans-serif'

export async function pdfCotizacion(c: Cotizacion, plano: Blob | undefined, papel: PapelFicha, t: (k: string) => string): Promise<Blob> {
  const { ancho, alto } = PAPEL[papel]
  const W = ancho - 2 * M
  await document.fonts.load(`12px ${FUENTE}`).catch(() => undefined)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(ancho * K)
  canvas.height = Math.round(alto * K)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const letra = (mm: number, peso = 400) => void (ctx.font = `${peso} ${mm * K}px ${FUENTE}`)
  const texto = (s: string, x: number, y: number, mm: number, o: { peso?: number; alinear?: CanvasTextAlign; color?: string } = {}) => {
    letra(mm, o.peso)
    ctx.fillStyle = o.color ?? TINTA
    ctx.textAlign = o.alinear ?? 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(s, x * K, y * K, W * K)
  }
  const lineas = (s: string, mm: number, max: number): string[] => {
    letra(mm)
    const out: string[] = []
    let l = ''
    for (const p of s.split(/\s+/).filter(Boolean)) {
      const prueba = l ? `${l} ${p}` : p
      if (l && ctx.measureText(prueba).width > W * K) {
        out.push(l)
        l = p
      } else l = prueba
    }
    if (l) out.push(l)
    return out.length > max ? [...out.slice(0, max - 1), `${out[max - 1]}…`] : out
  }
  const raya = (y: number, color = LINEA) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 0.25 * K
    ctx.beginPath()
    ctx.moveTo(M * K, y * K)
    ctx.lineTo((M + W) * K, y * K)
    ctx.stroke()
  }

  // Encabezado: la marca a la izquierda; "Cotización", número y fecha a la derecha.
  let y = M + 7
  texto(c.marca || ' ', M, y, 7, { peso: 700 })
  texto(t('compartir.pdf.titulo'), M + W, y - 1, 4.2, { peso: 700, alinear: 'right' })
  texto([c.numero, fechaLarga(c.hoy)].filter(Boolean).join(', '), M + W, y + 4.5, 3, { alinear: 'right', color: SUAVE })
  y += 9
  raya(y, TINTA)
  y += 8
  if (c.para) {
    texto(`${t('compartir.pdf.para')}: ${c.para}`, M, y, 3.8, { peso: 700 })
    y += 6
  }

  // El plano, ajustado a su caja.
  const altoPlano = papel === 'carta' ? 92 : 104
  const img = plano ? await createImageBitmap(plano).catch(() => undefined) : undefined
  if (img) {
    const s = Math.min(W / img.width, altoPlano / img.height)
    ctx.drawImage(img, (M + (W - img.width * s) / 2) * K, y * K, img.width * s * K, img.height * s * K)
  }
  y += (img ? altoPlano : 0) + 8

  texto(c.prenda, M, y, 4.6, { peso: 700 })
  y += 5.5
  for (const l of lineas(c.descripcion, 3.2, 5)) {
    texto(l, M, y, 3.2, { color: SUAVE })
    y += 4.6
  }
  y += 4

  // Cuentas: etiqueta a la izquierda, valor a la derecha.
  const filas: [string, string, boolean][] = [
    [t('compartir.pdf.cantidad'), String(c.cantidad), false],
    [t(c.conIva ? 'compartir.pdf.unitarioIva' : 'compartir.pdf.unitario'), plata(c.unitario), false],
    [t('compartir.pdf.total'), plata(c.total), true],
    [t('compartir.pdf.abono'), plata(c.abono), false],
    [t('compartir.pdf.saldo'), plata(c.saldo), true],
    ...(c.entrega ? [[t('compartir.pdf.entrega'), fechaLarga(c.entrega), true] as [string, string, boolean]] : []),
  ]
  raya(y)
  for (const [e, v, fuerte] of filas) {
    y += 8
    texto(e, M, y - 2.6, 3.6, { peso: fuerte ? 700 : 400 })
    texto(v, M + W, y - 2.6, 3.6, { peso: fuerte ? 700 : 400, alinear: 'right' })
    raya(y)
  }

  if (c.responsable) texto(c.responsable, M, alto - M, 3, { color: SUAVE })

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9))
  if (!blob) throw new Error('jpeg')
  const pagina = { ancho, alto, jpeg: new Uint8Array(await blob.arrayBuffer()), px: canvas.width, py: canvas.height }
  return new Blob([pdf([pagina], `Cotización ${c.numero}`) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
}
