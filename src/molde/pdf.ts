// PDF mínimo: una imagen JPEG por página, a tamaño exacto en mm. Sin dependencias.
// La escala la fija el propio archivo (MediaBox), así que no dependen de márgenes ni encabezados del navegador.

export interface PaginaPdf {
  /** Tamaño de la hoja en mm. */
  ancho: number
  alto: number
  jpeg: Uint8Array
  /** Tamaño de la imagen en píxeles. */
  px: number
  py: number
}

const pt = (mm: number) => Math.round((mm * 72000) / 25.4) / 1000

export function pdf(paginas: PaginaPdf[], titulo = ''): Uint8Array {
  const partes: (string | Uint8Array)[] = []
  const offsets: number[] = []
  let largo = 0
  const poner = (p: string | Uint8Array) => {
    const b = typeof p === 'string' ? new TextEncoder().encode(p) : p
    partes.push(b)
    largo += b.length
  }
  const objeto = (n: number, cuerpo: (string | Uint8Array)[]) => {
    offsets[n] = largo
    poner(`${n} 0 obj\n`)
    cuerpo.forEach(poner)
    poner('\nendobj\n')
  }
  // 1 catálogo, 2 páginas, 3 info; luego por página: hoja, contenido, imagen.
  const n = paginas.length
  const hoja = (i: number) => 4 + i * 3
  poner('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
  objeto(1, ['<< /Type /Catalog /Pages 2 0 R >>'])
  objeto(2, [`<< /Type /Pages /Count ${n} /Kids [${paginas.map((_, i) => `${hoja(i)} 0 R`).join(' ')}] >>`])
  const texto = titulo.replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7E]/g, (c) => `\\${c.charCodeAt(0) < 256 ? c.charCodeAt(0).toString(8).padStart(3, '0') : '077'}`)
  objeto(3, [`<< /Title (${texto}) /Producer (ConfeccIA) >>`])
  paginas.forEach((p, i) => {
    const w = pt(p.ancho)
    const h = pt(p.alto)
    const flujo = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`
    objeto(hoja(i), [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${hoja(i) + 2} 0 R >> >> /Contents ${hoja(i) + 1} 0 R >>`])
    objeto(hoja(i) + 1, [`<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`])
    objeto(hoja(i) + 2, [
      `<< /Type /XObject /Subtype /Image /Width ${p.px} /Height ${p.py} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`,
      p.jpeg,
      '\nendstream',
    ])
  })
  const total = 4 + n * 3
  const xref = largo
  poner(`xref\n0 ${total}\n0000000000 65535 f \n`)
  for (let i = 1; i < total; i++) poner(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  poner(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  const salida = new Uint8Array(largo)
  let o = 0
  for (const b of partes as Uint8Array[]) {
    salida.set(b, o)
    o += b.length
  }
  return salida
}
