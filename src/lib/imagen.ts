// Reencoda la imagen en el navegador: JPEG ≤ 2000 px, fondo blanco (por PNG con transparencia) y sin EXIF
// (ubicación, cámara), porque el canvas no copia metadatos.
const MAX_LADO = 2000

export async function reencodar(file: Blob, lado = MAX_LADO): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const escala = Math.min(1, lado / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * escala)
  canvas.height = Math.round(bmp.height * escala)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('sin canvas')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.88))
  if (!blob) throw new Error('no se pudo codificar')
  return blob
}

/** Plano en SVG → PNG para la ficha (el Excel no acepta SVG). El lado mayor queda en `lado` px, fondo blanco. */
export async function svgAPng(svg: string, lado = 1600): Promise<Blob> {
  const [, , w = 1, h = 1] = (/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '0 0 1 1').split(/[\s,]+/).map(Number)
  const escala = lado / Math.max(w, h)
  const ancho = Math.round(w * escala)
  const alto = Math.round(h * escala)
  // Sin width/height el navegador lo pinta a 300×150: se fijan al tamaño final para que el trazo salga nítido
  // (en lugar de los que traiga, como los mm de la tizada: un atributo repetido invalida el SVG).
  const conTamano = svg.replace(/^<svg\b[^>]*>/, (tag) => tag.replace(/\s(width|height)="[^"]*"/g, '').replace(/^<svg\b/, `<svg width="${ancho}" height="${alto}"`))
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(conTamano)}`
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('sin canvas')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, ancho, alto)
  ctx.drawImage(img, 0, 0, ancho, alto)
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw new Error('no se pudo codificar')
  return blob
}
