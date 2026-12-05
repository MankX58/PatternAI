// Identificación de imágenes por magic bytes (Excel solo garantiza PNG y JPEG).

export interface ImageInput {
  bytes: Uint8Array
}

export interface ImageInfo {
  type: 'png' | 'jpeg'
  width: number
  height: number
}

export function imageInfo(b: Uint8Array): ImageInfo {
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
    return { type: 'png', width: dv.getUint32(16), height: dv.getUint32(20) }
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i++
        continue
      }
      const marker = b[i + 1] ?? 0
      // SOF0..SOF15 salvo DHT(C4), JPG(C8), DAC(CC)
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { type: 'jpeg', height: dv.getUint16(i + 5), width: dv.getUint16(i + 7) }
      }
      i += 2 + dv.getUint16(i + 2)
    }
    throw new Error('JPEG sin dimensiones')
  }
  throw new Error('Formato de imagen no soportado: solo PNG o JPEG')
}
