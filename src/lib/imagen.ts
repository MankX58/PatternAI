// Reencoda la imagen en el navegador: JPEG ≤ 2000 px, fondo blanco (por PNG con transparencia) y sin EXIF
// (ubicación, cámara), porque el canvas no copia metadatos.
const MAX_LADO = 2000

export async function reencodar(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const escala = Math.min(1, MAX_LADO / Math.max(bmp.width, bmp.height))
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
