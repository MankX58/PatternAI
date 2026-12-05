// Abre cada .xlsx exportado en LibreOffice (headless), renderiza la página 1 y la compara con
// tests/visual/<nombre>.png. Uso: node scripts/render-compare.mjs tmp/export/*.xlsx
// UPDATE_BASELINE=1 escribe/reemplaza las capturas de referencia (hacerlo solo en la versión de LO fijada en CI).
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

const OUT = 'tmp/render'
const BASE = 'tests/visual'
const THRESHOLD = 0.1 // distancia de color por píxel (antialiasing y fuentes)
const MAX_DIFF = 0.01 // fracción máxima de píxeles distintos
const update = process.env.UPDATE_BASELINE === '1'

const files = process.argv.slice(2)
if (!files.length) throw new Error('Uso: node scripts/render-compare.mjs archivo.xlsx …')
mkdirSync(OUT, { recursive: true })
mkdirSync(BASE, { recursive: true })

let failed = 0
for (const file of files) {
  const name = basename(file, '.xlsx')
  execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', OUT, file], { stdio: 'inherit' })
  execFileSync('pdftoppm', ['-png', '-r', '80', '-f', '1', '-l', '1', '-singlefile', join(OUT, `${name}.pdf`), join(OUT, name)])
  const actualPath = join(OUT, `${name}.png`)
  const basePath = join(BASE, `${name}.png`)

  if (update) {
    copyFileSync(actualPath, basePath)
    console.log(`referencia actualizada: ${basePath}`)
    continue
  }
  if (!existsSync(basePath)) {
    console.error(`::error::Falta ${basePath}. Revisa ${actualPath} (artefacto "capturas-libreoffice") y, si está bien, guárdala ahí.`)
    failed++
    continue
  }
  const a = PNG.sync.read(readFileSync(actualPath))
  const b = PNG.sync.read(readFileSync(basePath))
  if (a.width !== b.width || a.height !== b.height) {
    console.error(`::error::${name}: tamaño ${a.width}×${a.height} ≠ referencia ${b.width}×${b.height}`)
    failed++
    continue
  }
  const diff = new PNG({ width: a.width, height: a.height })
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: THRESHOLD })
  const ratio = n / (a.width * a.height)
  const ok = ratio <= MAX_DIFF
  if (!ok) writeFileSync(join(OUT, `${name}-diff.png`), PNG.sync.write(diff))
  console.log(`${ok ? 'OK ' : '::error::'}${name}: ${(ratio * 100).toFixed(2)} % de píxeles distintos (máx ${MAX_DIFF * 100} %)`)
  if (!ok) failed++
}
process.exit(failed ? 1 : 0)
