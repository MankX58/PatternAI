// Genera server/templates/formato-taller.xlsx, la plantilla "Formato Taller" de la app: copia ANONIMIZADA
// de una ficha real llena. Se anonimizan los DATOS, no la estructura: pageSetup, combinadas, altos de
// fila, estilos, tamaño del cuadro de texto, anclajes, comentarios y entradas de carpeta del zip quedan
// como en el original. Cambios de estructura aprobados: variantes 2 y 3 con ajuste de texto y 11 pt como la 1,
// etiquetas TELA BASE/COMP con ajuste de texto, y fila 18
// a 69,95 pt como en las otras fichas reales (panty, bustier), para que quepan 3 líneas en las variantes.
// reference/ está fuera de git (datos personales); solo el resultado anonimizado se versiona.
// Uso: node scripts/make-fixture.ts
import { readFileSync, writeFileSync } from 'node:fs'
import JSZip from 'jszip'
import { Canvas } from '../tests/helpers/png.ts'
import { formatoTaller } from '../src/lib/xlsx-patch/formato-taller.ts'

const SRC = 'reference/Ficha_tecnica_vestido_de_bano.xlsx'
const OUT = 'server/templates/formato-taller.xlsx'
const NEUTRAL = 'ConfeccIA'
const FAKE_PATH = 'C:\\ConfeccIA\\' // ruta ficticia: el exportador debe quitarla y el test lo comprueba
const VARIANT_CELLS = ['F', 'G', 'H', 'J', 'K', 'L'].flatMap((c) => [`${c}17`, `${c}18`])
const LABEL_CELLS = ['A', 'E', 'I'].flatMap((c) => [`${c}17`, `${c}18`])

// Valor neutro por campo. Los textos con prefijo conservan la etiqueta original tal cual.
const PLACEHOLDER: Record<string, string> = {
  'meta.fecha': '01/01/2026',
  'meta.responsable': 'Nombre Responsable',
  'meta.ficha': '1/1',
  'meta.marca': 'Marca Ejemplo',
  'meta.linea': 'Línea - Público',
  'meta.coleccion': 'Colección Ejemplo',
  'meta.tipoPrenda': 'Prenda de ejemplo',
  'meta.descripcion':
    'Descripción de ejemplo de la prenda, con el largo habitual de una ficha llena para conservar el alto de la fila.',
  'curvaColor.color': 'Color ejemplo',
}
const placeholderFor = (field: string) =>
  PLACEHOLDER[field] ?? (field.endsWith('.codigo') ? 'COD-000' : field.endsWith('.hilo') ? 'Hilo ejemplo' : 'Material ejemplo')

const xmlText = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
const xmlEsc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const zip = await JSZip.loadAsync(readFileSync(SRC))
const put = (p: string, data: string | Uint8Array) => zip.file(p, data, { createFolders: false })
const read = async (p: string) => (await zip.file(p)?.async('string')) ?? ''
// names: se buscan también sus palabras sueltas; phrases: solo el valor completo.
const names = new Set<string>()
const phrases = new Set<string>()

// 1. Propiedades del documento: creador y último modificador.
let core = await read('docProps/core.xml')
for (const m of core.matchAll(/<(dc:creator|cp:lastModifiedBy)>([^<]*)</g)) if (m[2]) names.add(xmlText(m[2]))
core = core.replace(/<(dc:creator|cp:lastModifiedBy)>[^<]*</g, `<$1>${NEUTRAL}<`)
put('docProps/core.xml', core)

// 2. Ruta local guardada por Excel (x15ac:absPath).
const wbXml = await read('xl/workbook.xml')
for (const m of wbXml.matchAll(/<x15ac:absPath url="([^"]*)"/g)) if (m[1]) phrases.add(xmlText(m[1]))
put('xl/workbook.xml', wbXml.replace(/(<x15ac:absPath url=")[^"]*"/, `$1${xmlEsc(FAKE_PATH)}"`))

// 3. Autores de comentarios (el texto son instrucciones genéricas del formato y se conserva).
for (const p of Object.keys(zip.files).filter((f) => /^xl\/comments\d+\.xml$/.test(f))) {
  let x = await read(p)
  for (const m of x.matchAll(/<author>([^<]*)<\/author>/g)) if (m[1]) names.add(xmlText(m[1]))
  x = x.replace(/<author>[^<]*<\/author>/g, `<author>${NEUTRAL}</author>`)
  put(p, x)
}

// 4. Celdas de datos (las del mapping): su <si> pasa a un valor neutro.
let sheet = await read('xl/worksheets/sheet1.xml')
const sstIndexOf = new Map<string, number>()
const refsOfIndex = new Map<number, string[]>()
for (const m of sheet.matchAll(/<c r="([A-Z]+\d+)"[^>]*?t="s"[^>]*>\s*<v>(\d+)<\/v>/g)) {
  const ref = m[1] ?? ''
  const idx = Number(m[2])
  sstIndexOf.set(ref, idx)
  refsOfIndex.set(idx, [...(refsOfIndex.get(idx) ?? []), ref])
}
const sstXml = await read('xl/sharedStrings.xml')
const sis = [...sstXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => m[1] ?? '')
const siText = (i: number) => xmlText([...(sis[i] ?? '').matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => m[1]).join(''))
const dataRefs = new Set(formatoTaller.cells.map((c) => c.ref))
const newText = new Map<number, string>()
for (const t of formatoTaller.cells) {
  const idx = sstIndexOf.get(t.ref)
  if (idx === undefined) continue // vacía o numérica: no es personal
  if (/^tallas\.\d+\.nombre$/.test(t.field)) continue // S, M, L… no son datos personales
  const shared = (refsOfIndex.get(idx) ?? []).filter((r) => !dataRefs.has(r))
  if (shared.length) throw new Error(`El texto de ${t.ref} también lo usa ${shared.join(', ')}; revisar a mano.`)
  const original = siText(idx)
  let out = placeholderFor(t.field)
  if (t.mode === 'prefix') {
    const label = (t.prefix ?? '').replace(/[\s:]+$/, '')
    const m = new RegExp(`^${reEsc(label)}[\\s:]*`).exec(original)
    if (!m) throw new Error(`${t.ref}: no empieza por "${label}"`)
    const value = original.slice(m[0].length).trim()
    if (value) (t.field === 'meta.responsable' || t.field === 'meta.marca' ? names : phrases).add(value)
    out = m[0] + out
  } else if (original.trim()) {
    phrases.add(original.trim())
  }
  newText.set(idx, out)
}
let n = -1
put(
  'xl/sharedStrings.xml',
  sstXml.replace(/<si>([\s\S]*?)<\/si>/g, (all) => {
    n++
    const t = newText.get(n)
    return t === undefined ? all : `<si><t xml:space="preserve">${xmlEsc(t)}</t></si>`
  }),
)

// 5. Arreglos aprobados de la plantilla de la app (cada estilo se copia a un xf nuevo; los
//    originales no cambian porque otras celdas, como los encabezados, los comparten):
//    - variantes 2 y 3: ajustar texto y la misma letra que la variante 1 (11 pt);
//    - etiquetas TELA BASE / TELA COMP: ajustar texto para que no se recorten en columnas angostas.
let styles = await read('xl/styles.xml')
const xfsBlock = /<cellXfs count="(\d+)">([\s\S]*?)<\/cellXfs>/.exec(styles)
if (!xfsBlock) throw new Error('styles.xml sin cellXfs')
const xfs = [...(xfsBlock[2] ?? '').matchAll(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)].map((m) => m[0])
const styleOf = (ref: string) => {
  const s = Number(new RegExp(`<c r="${ref}"[^>]*?\\bs="(\\d+)"`).exec(sheet)?.[1] ?? NaN)
  if (Number.isNaN(s)) throw new Error(`${ref} sin estilo`)
  return s
}
const withWrap = (xf: string) =>
  /wrapText=/.test(xf)
    ? xf
    : /<alignment\b/.test(xf)
      ? xf.replace(/<alignment\b/,'<alignment wrapText="1"')
      : xf.replace(/\/>$/, ' applyAlignment="1"><alignment wrapText="1"/></xf>')
const variantFont = /fontId="(\d+)"/.exec(xfs[styleOf('B17')] ?? '')?.[1] ?? '0'
function restyle(refs: string[], edit: (xf: string) => string) {
  const done = new Map<number, number>()
  for (const ref of refs) {
    const s = styleOf(ref)
    if (!done.has(s)) {
      xfs.push(edit(xfs[s] ?? ''))
      done.set(s, xfs.length - 1)
    }
    sheet = sheet.replace(new RegExp(`(<c r="${ref}"[^>]*?\\bs=")\\d+"`), `$1${done.get(s)}"`)
  }
}
restyle(VARIANT_CELLS, (xf) => withWrap(xf).replace(/fontId="\d+"/, `fontId="${variantFont}"`))
restyle(LABEL_CELLS, withWrap)
sheet = sheet.replace(/(<row r="18"[^>]*\sht=")[\d.]+"/, '$169.95"')
styles = styles.replace(xfsBlock[0], `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>`)
put('xl/styles.xml', styles)
put('xl/worksheets/sheet1.xml', sheet)

// 6. Cuadro de texto: mismas runs y tamaños (8,5 pt), texto de ejemplo.
for (const p of Object.keys(zip.files).filter((f) => /^xl\/drawings\/drawing\d+\.xml$/.test(f))) {
  let k = 0
  const x = (await read(p)).replace(/<a:t( xml:space="preserve")?>([^<]*)<\/a:t>/g, (_a, sp: string | undefined, raw: string) => {
    const t = xmlText(raw)
    if (t.trim().length > 3) phrases.add(t.trim())
    const out = t.trim().endsWith(':') ? `Zona ${Math.floor(k / 2) + 1}:` : ' Texto de ejemplo de la especificación.'
    k++
    return `<a:t${sp ?? ''}>${xmlEsc(out)}</a:t>`
  })
  put(p, x)
}

// 7. Imágenes: dibujo neutro del mismo tamaño (planos y paletas son diseño de la usuaria).
for (const p of Object.keys(zip.files).filter((f) => /^xl\/media\/.+\.png$/i.test(f))) {
  const buf = await zip.file(p)!.async('uint8array')
  const dv = new DataView(buf.buffer, buf.byteOffset)
  const w = dv.getUint32(16)
  const h = dv.getUint32(20)
  const c = new Canvas(w, h, [245, 243, 238])
  c.grid(Math.round(Math.min(w, h) / 10), [215, 212, 205])
  c.rect(Math.round(w * 0.2), Math.round(h * 0.15), Math.round(w * 0.25), Math.round(h * 0.7), [120, 120, 120])
  c.rect(Math.round(w * 0.55), Math.round(h * 0.15), Math.round(w * 0.25), Math.round(h * 0.7), [120, 120, 120])
  put(p, c.png())
}

const out = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })

// 8. Verificación: ningún dato sensible del original ni ruta local aparece en el resultado.
const check = await JSZip.loadAsync(out)
const tokens = [...[...names].flatMap((s) => [s, ...s.split(/\s+/).filter((w) => w.length > 3)]), ...phrases].filter(
  (s) => s && s !== NEUTRAL,
)
const leaks: string[] = []
for (const p of Object.keys(check.files)) {
  if (check.files[p]?.dir || /\.(png|jpe?g)$/i.test(p)) continue
  const text = xmlText(await check.file(p)!.async('string'))
  for (const t of tokens) if (text.includes(t)) leaks.push(`${p}: "${t}"`)
  if (/[A-Z]:\\Users\\|\/Users\/|\/home\//i.test(text)) leaks.push(`${p}: ruta local`)
}
if (leaks.length) {
  console.error(`Datos sensibles sin anonimizar (${leaks.length}). No se escribió el fixture.`)
  if (process.env.DEBUG_FIXTURE) console.error(leaks.join('\n'))
  process.exit(1)
}
writeFileSync(OUT, out)
console.log(`Fixture anonimizado: ${OUT} (${out.length} bytes). Revisados ${tokens.length} términos sensibles: 0 fugas.`)
