// Abre cada .xlsx exportado en LibreOffice (headless), renderiza todas sus páginas y las compara con
// tests/visual/<nombre>.png (página 1) y tests/visual/<nombre>-p<N>.png (las demás: hojas adicionales, 3h).
// Uso: node scripts/render-compare.mjs tmp/export/*.xlsx
// UPDATE_BASELINE=1 escribe/reemplaza las capturas de referencia (hacerlo solo en la versión de LO fijada en CI).
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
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
  execFileSync('pdftoppm', ['-png', '-r', '80', join(OUT, `${name}.pdf`), join(OUT, `${name}-pag`)])
  // pdftoppm numera <nombre>-pag-1.png (o -01 con 10 páginas o más).
  const paginas = readdirSync(OUT)
    .map((f) => [f, new RegExp(`^${name}-pag-0*(\\d+)\\.png$`).exec(f)?.[1]])
    .filter(([, n]) => n)
    .map(([f, n]) => ({ n: Number(n), shot: f.replace(/-pag-0*\d+\.png$/, Number(n) === 1 ? '.png' : `-p${n}.png`), raw: f }))
    .sort((a, b) => a.n - b.n)
  for (const p of paginas) renameSync(join(OUT, p.raw), join(OUT, p.shot))

  for (const { shot } of paginas) {
    const id = shot.replace(/\.png$/, '')
    const actualPath = join(OUT, shot)
    const basePath = join(BASE, shot)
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
      console.error(`::error::${id}: tamaño ${a.width}×${a.height} ≠ referencia ${b.width}×${b.height}`)
      failed++
      continue
    }
    const diff = new PNG({ width: a.width, height: a.height })
    const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: THRESHOLD })
    const ratio = n / (a.width * a.height)
    const ok = ratio <= MAX_DIFF
    if (!ok) writeFileSync(join(OUT, `${id}-diff.png`), PNG.sync.write(diff))
    console.log(`${ok ? 'OK ' : '::error::'}${id}: ${(ratio * 100).toFixed(2)} % de píxeles distintos (máx ${MAX_DIFF * 100} %)`)
    if (!ok) failed++
  }
  // Una referencia de página que ya no sale (la hoja se quitó) también es un cambio a revisar.
  for (const f of readdirSync(BASE).filter((f) => new RegExp(`^${name}-p\\d+\\.png$`).test(f))) {
    if (!paginas.some((p) => p.shot === f)) {
      console.error(`::error::${f} existe en ${BASE} pero el export ya no tiene esa página.`)
      failed++
    }
  }
}
process.exit(failed ? 1 : 0)
