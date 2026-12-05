// PNG mínimo para tests y fixtures (sin dependencias): lienzo RGB + codificador con zlib.
import { deflateSync } from 'node:zlib'

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff
  for (const b of buf) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const dv = new DataView(out.buffer)
  dv.setUint32(0, data.length)
  out.set(new TextEncoder().encode(type), 4)
  out.set(data, 8)
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

export type RGB = [number, number, number]

export class Canvas {
  readonly px: Uint8Array
  readonly width: number
  readonly height: number
  constructor(width: number, height: number, bg: RGB = [255, 255, 255]) {
    this.width = width
    this.height = height
    this.px = new Uint8Array(width * height * 3)
    for (let i = 0; i < width * height; i++) this.px.set(bg, i * 3)
  }

  set(x: number, y: number, c: RGB): void {
    x = Math.round(x)
    y = Math.round(y)
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) this.px.set(c, (y * this.width + x) * 3)
  }

  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let j = Math.max(0, y); j < Math.min(this.height, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.width, x + w); i++) this.px.set(c, (j * this.width + i) * 3)
  }

  /** Círculo (contorno): deja ver a simple vista si la imagen se deforma. */
  circle(cx: number, cy: number, r: number, c: RGB, stroke = 4): void {
    for (let a = 0; a < Math.PI * 2; a += 0.5 / r)
      for (let s = 0; s < stroke; s++) this.set(cx + (r - s) * Math.cos(a), cy + (r - s) * Math.sin(a), c)
  }

  grid(step: number, c: RGB): void {
    for (let x = 0; x < this.width; x += step) this.rect(x, 0, 1, this.height, c)
    for (let y = 0; y < this.height; y += step) this.rect(0, y, this.width, 1, c)
  }

  png(): Uint8Array {
    const ihdr = new Uint8Array(13)
    const dv = new DataView(ihdr.buffer)
    dv.setUint32(0, this.width)
    dv.setUint32(4, this.height)
    ihdr.set([8, 2, 0, 0, 0], 8) // 8 bits, RGB
    const raw = new Uint8Array((this.width * 3 + 1) * this.height)
    for (let y = 0; y < this.height; y++) raw.set(this.px.subarray(y * this.width * 3, (y + 1) * this.width * 3), y * (this.width * 3 + 1) + 1)
    const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const parts = [sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array())]
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
    let o = 0
    for (const p of parts) {
      out.set(p, o)
      o += p.length
    }
    return out
  }
}

/** Plano de prueba: cuadrícula + círculo centrado + marco, en la proporción pedida. */
export function testSketch(width: number, height: number): Uint8Array {
  const c = new Canvas(width, height, [250, 250, 247])
  c.grid(Math.round(Math.min(width, height) / 12), [220, 220, 215])
  c.rect(0, 0, width, 6, [30, 27, 24])
  c.rect(0, height - 6, width, 6, [30, 27, 24])
  c.rect(0, 0, 6, height, [30, 27, 24])
  c.rect(width - 6, 0, 6, height, [30, 27, 24])
  const r = Math.min(width, height) * 0.4
  c.circle(width / 2, height / 2, r, [184, 49, 42], 6)
  return c.png()
}

/** Paleta de prueba: muestras de color en fila. */
export function testPalette(colors: RGB[], width = 1000, height = 480): Uint8Array {
  const c = new Canvas(width, height, [255, 255, 255])
  const w = Math.floor(width / colors.length)
  colors.forEach((col, i) => c.rect(i * w + 12, 40, w - 24, height - 120, col))
  return c.png()
}
