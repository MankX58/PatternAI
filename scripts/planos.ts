// Dibujos planos (frente y espalda) de FreeSewing → SVG estáticos en public/catalog/planos/<slug>.svg.
// Fuente: componentes LineDrawing de @freesewing/react 4.10.2 (MIT, como todo el monorepo; ver PLAN.md §6).
// Los .mjs se tratan como DATOS: se leen sus elementos SVG como texto y se convierten a SVG plano.
// No se ejecuta ni se importa código del paquete (no se instala: trae editor, gráficas y PDF).
// Para regenerar: `npm pack @freesewing/react@4.10.2` (verifica la integridad) y extraer
// package/components/LineDrawing en tmp/freesewing-react/ (ver README).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const REACT_PKG = '@freesewing/react@4.10.2'
export const LINEDRAWING_DIR = 'tmp/freesewing-react/package/components/LineDrawing'
export const PLANOS_DIR = 'public/catalog/planos'

const pascal = (slug: string) => slug[0]!.toUpperCase() + slug.slice(1)
const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())
const fmt = (n: number) => String(Math.round(n * 1000) / 1000)

/** Evalúa expresiones numéricas simples del JSX (`stroke * 0.5`, `0.3`). Solo dígitos y operadores: nada más se evalúa. */
function numero(expr: string, stroke: number): number {
  const e = expr.replace(/\bstroke\b/g, String(stroke)).trim()
  if (!/^[\d.\s*/+()-]+$/.test(e)) throw new Error(`Expresión no soportada: ${expr}`)
  return Function(`"use strict"; return (${e})`)() as number
}

/** Ayudas de shared.mjs (regular, thin, veryThin, dashed) convertidas a atributos. */
function ayuda(nombre: string, arg: string, stroke: number): string {
  const s = arg.trim() ? numero(arg, stroke) : 1
  if (nombre === 'regular') return `stroke-width="${fmt(s)}"`
  if (nombre === 'thin') return `stroke-width="${fmt(s / 1.3)}"`
  if (nombre === 'veryThin') return `stroke-width="${fmt(s / 2)}"`
  if (nombre === 'dashed') return `stroke-dasharray="${fmt(s * 1.2)},${fmt(s * 0.8)}"`
  throw new Error(`Ayuda desconocida: ${nombre}`)
}

function estilo(obj: string): string {
  return obj
    .split(',')
    .map((kv) => kv.split(':').map((x) => x.trim().replace(/^['"]|['"]$/g, '')))
    .filter(([k, v]) => k && v)
    .map(([k, v]) => `${kebab(k!)}:${v}`)
    .join(';')
}

/** JSX de un fragmento (<path …/>, <g>, <use>…) → SVG. Lo que no se reconoce hace fallar el pipeline. */
export function jsxASvg(jsx: string, stroke: number): string {
  return jsx
    .replace(/(^|\s)\/\/[^\n]*/gm, '$1') // comentarios de línea dentro de una etiqueta
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\{' '\}/g, ' ')
    .replace(/\skey=(?:"[^"]*"|\{[^}]*\})/g, '')
    .replace(/\{\.\.\.(\w+)\(([^)]*)\)\}/g, (_, n: string, a: string) => ayuda(n, a, stroke))
    .replace(/\sstyle=\{\{([^}]*)\}\}/g, (_, o: string) => ` style="${estilo(o)}"`)
    .replace(/\s([a-zA-Z:]+)=\{([^{}]*)\}/g, (_, k: string, v: string) => {
      const val = /^['"].*['"]$/.test(v.trim()) ? v.trim().slice(1, -1) : fmt(numero(v, stroke))
      return ` ${k === 'xlinkHref' ? 'href' : kebab(k)}="${val}"`
    })
    .replace(/\s(strokeWidth|strokeDasharray|strokeLinecap|strokeLinejoin|fillOpacity|strokeOpacity|textAnchor|fontSize|xlinkHref)=/g, (_, k: string) => ` ${k === 'xlinkHref' ? 'href' : kebab(k)}=`)
    .replace(/<\/?>/g, '')
    .replace(/-?\d+\.\d{3,}/g, (n) => fmt(Number(n)))
    .replace(/\s*\n\s*/g, ' ')
    .replace(/<(\w+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g, (_, tag: string, attrs: string, cierre: string) => {
      // Como en React, el último atributo repetido gana (p. ej. {...thin} y luego strokeWidth).
      const m = new Map([...attrs.matchAll(/([\w:-]+)="([^"]*)"/g)].map((a) => [a[1]!, a[2]!]))
      return `<${tag}${[...m].map(([k, v]) => ` ${k}="${v}"`).join('')}${cierre ? ' /' : ''}>`
    })
    .trim()
}

/** Cuerpo JSX de `const Nombre = ({ stroke }) => ( … )` en el archivo. */
function cuerpo(src: string, nombre: string): string | undefined {
  return entreParentesis(src, new RegExp(`const ${nombre} = \\([^)]*\\) => \\(`).exec(src))
}

/** Cuerpo de `const nombre = ( … )` (fragmento sin parámetros, p. ej. `defs`). */
function cuerpoConst(src: string, nombre: string): string | undefined {
  return entreParentesis(src, new RegExp(`const ${nombre} = \\(`).exec(src))
}

function entreParentesis(src: string, m: RegExpExecArray | null): string | undefined {
  if (!m) return undefined
  let depth = 1
  let i = m.index + m[0].length
  const start = i
  for (; i < src.length && depth; i++) {
    if (src[i] === '(') depth++
    else if (src[i] === ')') depth--
  }
  return src.slice(start, i - 1)
}

/** SVG del plano de un diseño (frente + espalda como los muestra FreeSewing), o undefined si no tiene. */
export function planoDe(slug: string, dir = LINEDRAWING_DIR): string | undefined {
  const file = join(dir, `${slug}.mjs`)
  if (!existsSync(file)) return undefined
  let src = readFileSync(file, 'utf8')
  // Alias (`export const Simone = SimoneFront`): se usa el componente al que apunta.
  const alias = new RegExp(`export const ${pascal(slug)} = (\\w+)\\s*$`, 'm').exec(src)?.[1]
  if (alias) src = src.replace(`export const ${alias} =`, `export const ${pascal(slug)} =`)
  // Fragmentos con nombre (`const defs = ( … )`) usados como {defs}: se insertan en su lugar.
  src = src.replace(/\{(\w+)\}/g, (m, n: string) => (/^[a-z]/.test(n) && n !== 'stroke' ? (cuerpoConst(src, n) ?? m) : m))
  const main = new RegExp(`export const ${pascal(slug)} = [\\s\\S]*?<LineDrawingWrapper([^>]*)>([\\s\\S]*?)</LineDrawingWrapper>`).exec(src)
  if (!main) return undefined
  const viewBox = /viewBox="([^"]+)"/.exec(main[1]!)?.[1] ?? '0 0 100 100'
  const scale = numero(/const strokeScale = ([\d.]+)/.exec(src)?.[1] ?? '1', 1)
  // Los hijos del componente principal: <Front stroke={…} />, <Back …/> o elementos sueltos.
  const partes = [...main[2]!.matchAll(/<(\w+)\s+stroke=\{[^}]*\}\s*\/>/g)].map((m) => m[1]!)
  const svg = partes.length
    ? partes.map((p) => cuerpo(src, p) ?? '').join(' ')
    : main[2]!
  const body = jsxASvg(svg, scale)
  if (/[{}]/.test(body)) throw new Error(`${slug}: quedó JSX sin convertir`)
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${viewBox}" color="#1e1b18" fill="none" stroke="currentColor" stroke-width="${fmt(scale)}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>\n`
}

/** Escribe public/catalog/planos/<slug>.svg para cada preset con dibujo. El catálogo marca `plano` según exista el archivo. */
function main() {
  if (!existsSync(LINEDRAWING_DIR)) throw new Error(`Falta ${LINEDRAWING_DIR}: extrae ${REACT_PKG} (ver README).`)
  const presets = JSON.parse(readFileSync('src/catalog/presets.json', 'utf8')) as { slug: string }[]
  mkdirSync(PLANOS_DIR, { recursive: true })
  let n = 0
  for (const { slug } of presets) {
    const svg = planoDe(slug)
    if (!svg) continue
    writeFileSync(join(PLANOS_DIR, `${slug}.svg`), svg)
    n++
  }
  console.log(`${n} planos de ${presets.length} presets en ${PLANOS_DIR}.`)
}

if (process.argv[1]?.endsWith('planos.ts')) main()
