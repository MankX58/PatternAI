// Contraste AA (WCAG 2.x, ≥ 4,5:1) de cada par texto/fondo que usa la UI, en claro y en oscuro.
// Lee los valores reales de src/styles/tokens.css (resuelve var()).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/styles/tokens.css', 'utf8')

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector + ' {')
  if (start < 0) throw new Error(`no está ${selector}`)
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start))
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))
}

const claro = block(':root')
const oscuro = { ...claro, ...block(":root[data-theme='oscuro']") }

function resolve(vars: Record<string, string>, name: string): string {
  let v = vars[name]
  for (let i = 0; v?.startsWith('var('); i++) v = vars[v.slice(4, -1)]
  if (!v || !/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`${name} no es un color: ${v}`)
  return v
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

// [texto, fondo]: todos los que aparecen juntos en base.css y en las páginas.
const PARES: [string, string][] = [
  ['--texto', '--fondo'],
  ['--texto-suave', '--fondo'],
  ['--texto', '--superficie'],
  ['--texto-suave', '--superficie'],
  ['--enlace', '--fondo'],
  ['--enlace', '--superficie'],
  ['--error', '--fondo'],
  ['--error', '--superficie'],
  ['--acento', '--fondo'],
  ['--exito', '--fondo'],
  ['--pieza-texto', '--pieza'],
  ['--texto-suave', '--pieza'],
  ['--mesa-texto', '--mesa'],
  ['--brand-primario-texto', '--brand-primario'],
]

describe.each([
  ['claro', claro],
  ['oscuro', oscuro],
])('contraste AA en tema %s', (_, vars) => {
  it.each(PARES)('%s sobre %s ≥ 4,5', (fg, bg) => {
    expect(ratio(resolve(vars, fg), resolve(vars, bg))).toBeGreaterThanOrEqual(4.5)
  })

  it('el foco se distingue del fondo (≥ 3:1)', () => {
    expect(ratio(resolve(vars, '--foco'), resolve(vars, '--fondo'))).toBeGreaterThanOrEqual(3)
  })

  // WCAG 1.4.11: el borde de campos y controles se ve sobre la página y sobre las tarjetas.
  it.each(['--fondo', '--superficie'])('el borde de los campos sobre %s ≥ 3:1', (bg) => {
    expect(ratio(resolve(vars, '--borde-campo'), resolve(vars, bg))).toBeGreaterThanOrEqual(3)
  })
})

it('el oscuro por preferencia del sistema es idéntico al tema oscuro explícito', () => {
  const media = css.slice(css.indexOf('@media (prefers-color-scheme: dark)'))
  const body = media.slice(media.indexOf('{', media.indexOf(':root')) + 1, media.indexOf('}'))
  const vars = Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))
  expect(vars).toEqual(block(":root[data-theme='oscuro']"))
})
