// Color de una tela por su nombre en español (es-CO) o por su código HEX. Lo usan las muestras de "Mis fichas", el código
// que se llena solo en las variantes de color y las paletas de la ficha. Si no se reconoce, null: no se inventa un color.
import { normalizar } from '../catalog/buscar.ts'

/** Referencia de cada nombre de color de tela (el código del proveedor textil, si lo hay, lo escribe la marca). */
const NOMBRES: Record<string, string> = {
  negro: '#121212', blanco: '#ffffff', 'blanco hueso': '#f2ede1', hueso: '#f2ede1', marfil: '#f4efe0', crudo: '#efe6d2', perla: '#ece9e2',
  beige: '#d9c3a0', arena: '#d6c3a3', piel: '#e0b99a', nude: '#e0b99a', camel: '#b98a55', caqui: '#b5a27a', khaki: '#b5a27a',
  cafe: '#6b4a32', marron: '#6b4a32', chocolate: '#4a2f22', terracota: '#b5583a', cobre: '#b4693e', bronce: '#8c6b3e', dorado: '#c9a23a',
  champana: '#e8d7b4', gris: '#8c8c8c', 'gris jaspe': '#a7a7a2', jaspe: '#a7a7a2', plata: '#c4c7cc', plateado: '#c4c7cc', grafito: '#3a3a3c',
  azul: '#2f5aa8', 'azul rey': '#2251c9', 'azul cielo': '#87c3e8', 'azul oscuro': '#1d2f5e', 'azul marino': '#1b2a4a', marino: '#1b2a4a',
  'azul petroleo': '#1f5b6b', petroleo: '#1f5b6b', 'azul turqui': '#1b3f8b', turqui: '#1b3f8b', celeste: '#8ec3e6', 'azul bebe': '#b8d8f0',
  turquesa: '#2bb3b1', aguamarina: '#7fd6c2', verde: '#3c8a4e', 'verde militar': '#4b5320', militar: '#4b5320', oliva: '#6b7a3a',
  'verde oliva': '#6b7a3a', esmeralda: '#1f8a5b', 'verde esmeralda': '#1f8a5b', menta: '#a8e0c6', 'verde menta': '#a8e0c6',
  'verde limon': '#a6c93a', 'verde botella': '#1f4d35', amarillo: '#f2c230', mostaza: '#c99a2e', naranja: '#e9782f', durazno: '#f6b89a',
  salmon: '#f29f84', coral: '#f0766a', rojo: '#c8312a', 'rojo vino': '#6d1f2c', vinotinto: '#6d1f2c', vino: '#6d1f2c', borgona: '#6d1f2c',
  rosado: '#f2a7bd', rosa: '#f2a7bd', 'rosa palo': '#d8a7a8', 'palo de rosa': '#d8a7a8', fucsia: '#d6338a', magenta: '#c2307f',
  lila: '#b9a3d6', lavanda: '#c9b8e6', morado: '#6c3a8c', violeta: '#6c3a8c', uva: '#5b2a5e', berenjena: '#4a2341',
}

const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i

/** "#a1B" o "a1b2c3" → "#AA11BB" / "#A1B2C3"; null si no es un HEX. */
export function hexValido(codigo: string): string | null {
  const m = HEX.exec(codigo.trim())?.[1]
  if (!m) return null
  return `#${(m.length === 3 ? [...m].map((c) => c + c).join('') : m).toUpperCase()}`
}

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

/** Luminancia relativa (0 = negro, 1 = blanco) de un HEX "#RRGGBB". */
export function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function colorCss(nombre: string, codigo: string): string | null {
  return hexValido(codigo) ?? hexDeNombre(nombre)
}
