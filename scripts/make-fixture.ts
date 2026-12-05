// Genera tests/fixtures/formato-taller.xlsx: copia ANONIMIZADA de reference/plantillas fichas.xlsx.
// reference/ está fuera de git (datos personales); solo el fixture anonimizado se versiona.
// Uso: node scripts/make-fixture.ts
import { readFileSync, writeFileSync } from 'node:fs'
import JSZip from 'jszip'
import { Canvas } from '../tests/helpers/png.ts'

const SRC = 'reference/plantillas fichas.xlsx'
const OUT = 'tests/fixtures/formato-taller.xlsx'
const NEUTRAL = 'ConfeccIA'

// Celdas "ETIQUETA + valor": se conserva la etiqueta y se pone un valor neutro.
const PLACEHOLDERS: [RegExp, string][] = [
  [/^(RESPONSABLE\s*:\s*).*/s, '$1Nombre Responsable'],
  [/^(FICHA No\.\s*).*/s, '$11/1'],
  [/^(MARCA\s+).*/s, '$1Marca Ejemplo'],
  [/^(LÍNEA\s*:\s*).*/s, '$1Línea - Público'],
  [/^(COLECCIÓN\s+).*/s, '$1Colección Ejemplo'],
  [/^(TIPO PRENDA\s+).*/s, '$1Prenda de ejemplo'],
  [/^(DESCRIPCIÓN\s*:\s*).*/s, '$1Descripción de ejemplo de la prenda.'],
]

const xmlText = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
const xmlEsc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const zip = await JSZip.loadAsync(readFileSync(SRC))
// names: se buscan también sus palabras sueltas; phrases: solo el valor completo.
const names = new Set<string>()
const phrases = new Set<string>()
const read = async (p: string) => (await zip.file(p)?.async('string')) ?? ''

// 1. Propiedades del documento: creador y último modificador.
let core = await read('docProps/core.xml')
for (const m of core.matchAll(/<(dc:creator|cp:lastModifiedBy)>([^<]*)</g)) if (m[2]) names.add(xmlText(m[2]))
core = core.replace(/<(dc:creator|cp:lastModifiedBy)>[^<]*</g, `<$1>${NEUTRAL}<`)
zip.file('docProps/core.xml', core, { createFolders: false })

// 1b. Ruta local del autor guardada por Excel (x15ac:absPath) en workbook.xml.
const wbXml = await read('xl/workbook.xml')
zip.file('xl/workbook.xml', wbXml.replace(/(<x15ac:absPath url=")[^"]*"/, '$1C:\\"'), { createFolders: false })

// 2. Autores de comentarios (el texto de los comentarios son instrucciones genéricas y se conserva).
for (const p of Object.keys(zip.files).filter((f) => /^xl\/comments\d+\.xml$/.test(f))) {
  let x = await read(p)
  for (const m of x.matchAll(/<author>([^<]*)<\/author>/g)) if (m[1]) names.add(xmlText(m[1]))
  x = x.replace(/<author>[^<]*<\/author>/g, `<author>${NEUTRAL}</author>`)
  zip.file(p, x, { createFolders: false })
}

// 3. Shared strings: valores de encabezado.
let sst = await read('xl/sharedStrings.xml')
sst = sst.replace(/<t( xml:space="preserve")?>([^<]*)<\/t>/g, (all, sp: string | undefined, raw: string) => {
  const text = xmlText(raw)
  for (const [re, rep] of PLACEHOLDERS) {
    const m = re.exec(text)
    if (m?.[1] !== undefined) {
      const value = text.slice(m[1].length).trim()
      if (value) (/^(RESPONSABLE|MARCA)/.test(text) ? names : phrases).add(value)
      return `<t${sp ?? ''}>${xmlEsc(text.replace(re, rep))}</t>`
    }
  }
  return all
})
zip.file('xl/sharedStrings.xml', sst, { createFolders: false })

// 4. Cuadro de texto: especificaciones de ejemplo con el mismo formato (etiqueta en negrita + texto).
for (const p of Object.keys(zip.files).filter((f) => /^xl\/drawings\/drawing\d+\.xml$/.test(f))) {
  let x = await read(p)
  let i = 0
  x = x.replace(/<a:t( xml:space="preserve")?>([^<]*)<\/a:t>/g, (_a, sp: string | undefined, raw: string) => {
    const t = xmlText(raw)
    const out = t.trim().endsWith(':') ? `Zona ${Math.floor(i / 2) + 1}:` : ' Texto de ejemplo de la especificación.'
    i++
    return `<a:t${sp ?? ''}>${xmlEsc(out)}</a:t>`
  })
  zip.file(p, x, { createFolders: false })
}

// 5. Imágenes: se reemplazan por un dibujo neutro del mismo tamaño.
for (const p of Object.keys(zip.files).filter((f) => /^xl\/media\/.+\.png$/i.test(f))) {
  const buf = await zip.file(p)!.async('uint8array')
  const dv = new DataView(buf.buffer, buf.byteOffset)
  const w = dv.getUint32(16)
  const h = dv.getUint32(20)
  const c = new Canvas(w, h, [245, 243, 238])
  c.grid(Math.round(Math.min(w, h) / 10), [215, 212, 205])
  c.rect(Math.round(w * 0.2), Math.round(h * 0.15), Math.round(w * 0.25), Math.round(h * 0.7), [120, 120, 120])
  c.rect(Math.round(w * 0.55), Math.round(h * 0.15), Math.round(w * 0.25), Math.round(h * 0.7), [120, 120, 120])
  zip.file(p, c.png(), { createFolders: false })
}

const out = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })

// 6. Verificación: ningún dato sensible del original aparece en el fixture.
const check = await JSZip.loadAsync(out)
const tokens = [...[...names].flatMap((s) => [s, ...s.split(/\s+/).filter((w) => w.length > 3)]), ...phrases].filter(
  (s) => s && s !== NEUTRAL,
)
const leaks: string[] = []
for (const p of Object.keys(check.files)) {
  if (check.files[p]?.dir || /\.(png|jpe?g)$/i.test(p)) continue
  const text = xmlText(await check.file(p)!.async('string'))
  for (const t of tokens) if (text.includes(t)) leaks.push(`${p}: "${t}"`)
}
if (leaks.length) {
  console.error(`Datos sensibles sin anonimizar (${leaks.length}). No se escribió el fixture.`)
  if (process.env.DEBUG_FIXTURE) console.error(leaks.join('\n'))
  process.exit(1)
}
writeFileSync(OUT, out)
console.log(`Fixture anonimizado: ${OUT} (${out.length} bytes). Revisados ${tokens.length} términos sensibles: 0 fugas.`)
