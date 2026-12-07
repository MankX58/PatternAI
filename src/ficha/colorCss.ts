// Color de una tela por su nombre en español (es-CO) o por su código HEX. Lo usan las muestras de "Mis fichas", el código
// que se llena solo en las variantes de color y las paletas de la ficha. Si no se reconoce, null: no se inventa un color.
import { normalizar } from '../catalog/buscar.ts'

/**
 * Referencia de cada nombre de color de tela (el código del proveedor textil, si lo hay, lo escribe la marca). Con el
 * mismo HEX, el primero es el nombre que se propone al elegir un color con el selector.
 */
const COLORES: [string, string][] = [
  ['Negro', '#121212'], ['Blanco', '#ffffff'], ['Blanco hueso', '#f2ede1'], ['Hueso', '#f2ede1'], ['Marfil', '#f4efe0'], ['Crudo', '#efe6d2'],
  ['Perla', '#ece9e2'], ['Beige', '#d9c3a0'], ['Arena', '#d6c3a3'], ['Piel', '#e0b99a'], ['Nude', '#e0b99a'], ['Camel', '#b98a55'],
  ['Caqui', '#b5a27a'], ['Khaki', '#b5a27a'], ['Café', '#6b4a32'], ['Marrón', '#6b4a32'], ['Chocolate', '#4a2f22'], ['Terracota', '#b5583a'],
  ['Cobre', '#b4693e'], ['Bronce', '#8c6b3e'], ['Dorado', '#c9a23a'], ['Champaña', '#e8d7b4'], ['Gris', '#8c8c8c'], ['Gris jaspe', '#a7a7a2'],
  ['Jaspe', '#a7a7a2'], ['Plata', '#c4c7cc'], ['Plateado', '#c4c7cc'], ['Grafito', '#3a3a3c'], ['Azul', '#2f5aa8'], ['Azul rey', '#2251c9'],
  ['Azul cielo', '#87c3e8'], ['Azul oscuro', '#1d2f5e'], ['Azul marino', '#1b2a4a'], ['Marino', '#1b2a4a'], ['Azul petróleo', '#1f5b6b'],
  ['Petróleo', '#1f5b6b'], ['Azul turquí', '#1b3f8b'], ['Turquí', '#1b3f8b'], ['Celeste', '#8ec3e6'], ['Azul bebé', '#b8d8f0'],
  ['Turquesa', '#2bb3b1'], ['Aguamarina', '#7fd6c2'], ['Verde', '#3c8a4e'], ['Verde militar', '#4b5320'], ['Militar', '#4b5320'],
  ['Verde oliva', '#6b7a3a'], ['Oliva', '#6b7a3a'], ['Verde esmeralda', '#1f8a5b'], ['Esmeralda', '#1f8a5b'], ['Verde menta', '#a8e0c6'],
  ['Menta', '#a8e0c6'], ['Verde limón', '#a6c93a'], ['Verde botella', '#1f4d35'], ['Amarillo', '#f2c230'], ['Mostaza', '#c99a2e'],
  ['Naranja', '#e9782f'], ['Durazno', '#f6b89a'], ['Salmón', '#f29f84'], ['Coral', '#f0766a'], ['Rojo', '#c8312a'], ['Rojo vino', '#6d1f2c'],
  ['Vinotinto', '#6d1f2c'], ['Vino', '#6d1f2c'], ['Borgoña', '#6d1f2c'], ['Rosado', '#f2a7bd'], ['Rosa', '#f2a7bd'], ['Rosa palo', '#d8a7a8'],
  ['Palo de rosa', '#d8a7a8'], ['Fucsia', '#d6338a'], ['Magenta', '#c2307f'], ['Lila', '#b9a3d6'], ['Lavanda', '#c9b8e6'], ['Morado', '#6c3a8c'],
  ['Violeta', '#6c3a8c'], ['Uva', '#5b2a5e'], ['Berenjena', '#4a2341'],
]
const NOMBRES: Record<string, string> = Object.fromEntries(COLORES.map(([n, h]) => [normalizar(n), h]))

const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i

/** "#a1B" o "a1b2c3" → "#AA11BB" / "#A1B2C3"; null si no es un HEX. */
export function hexValido(codigo: string): string | null {
  const m = HEX.exec(codigo.trim())?.[1]
  if (!m) return null
  return `#${(m.length === 3 ? [...m].map((c) => c + c).join('') : m).toUpperCase()}`
}

/** Un código escrito completo ("#F54927" o "F54927"). Mientras se escribe, "#F54" no cuenta: aún no es el color. */
export const hexCompleto = (s: string) => (/^#?[0-9a-f]{6}$/i.test(s.trim()) ? hexValido(s) : null)

const mezclar = (hex: string, con: number, t: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + con * t).toString(16).padStart(2, '0')).join('')}`

/** HEX de un nombre de color ("Azul marino", "verde claro", "Rojos"); null si no está en la tabla. */
export function hexDeNombre(nombre: string): string | null {
  const n = normalizar(nombre).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
  const base = (s: string) => NOMBRES[s] ?? NOMBRES[s.replace(/s$/, '')] ?? NOMBRES[s.replace(/es$/, '')]
  const exacto = base(n)
  if (exacto) return exacto.toUpperCase()
  // "Azul claro", "verde oscuro": el color de la tabla aclarado u oscurecido.
  const m = /^(.+) (claro|oscuro)$/.exec(n)
  const raiz = m?.[1] && base(m[1])
  if (!raiz || !m) return null
  return mezclar(raiz, m[2] === 'claro' ? 255 : 0, m[2] === 'claro' ? 0.45 : 0.4).toUpperCase()
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

/** El nombre de la tabla más parecido a un color (para el color elegido con el selector del degradado). */
export function nombreDeHex(hex: string): string {
  const [r, g, b] = rgb(hex)
  let mejor = COLORES[0] as [string, string]
  let menor = Infinity
  for (const c of COLORES) {
    const [r2, g2, b2] = rgb(c[1])
    // Distancia con el peso de cada canal en el ojo ("redmean"): basta para nombrar un color de tela.
    const m = (r + r2) / 2
    const d = (2 + m / 256) * (r - r2) ** 2 + 4 * (g - g2) ** 2 + (2 + (255 - m) / 256) * (b - b2) ** 2
    if (d < menor) [mejor, menor] = [c, d]
  }
  return mejor[0]
}

/** Luminancia relativa (0 = negro, 1 = blanco) de un HEX "#RRGGBB". */
export function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Color de una muestra: el código si es un HEX, el del nombre o, en un degradado ("#47243B #0A0508"), el primero. */
export function colorCss(nombre: string, codigo: string): string | null {
  return hexValido(codigo) ?? hexDeNombre(nombre) ?? hexValido(/#[0-9a-f]{6}/i.exec(codigo)?.[0] ?? '')
}
