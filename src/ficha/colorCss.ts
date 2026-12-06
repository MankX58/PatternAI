// Color para la muestra de una ficha en "Mis fichas": el código HEX si lo trae (fichas desde una foto) o un nombre
// común en español. Si no se reconoce, null (la tarjeta muestra el nombre sin muestra).
import { normalizar } from '../catalog/buscar.ts'

const NOMBRES: Record<string, string> = {
  negro: '#1e1b18', blanco: '#ffffff', marfil: '#f4efe0', crudo: '#efe6d2', beige: '#d9c3a0', nude: '#e0b99a', camel: '#b98a55',
  cafe: '#6b4a32', marron: '#6b4a32', chocolate: '#4a2f22', gris: '#8c8c8c', plata: '#c4c7cc', azul: '#2f5aa8', 'azul oscuro': '#1d2f5e',
  'azul marino': '#1b2a4a', marino: '#1b2a4a', celeste: '#8ec3e6', turquesa: '#2bb3b1', verde: '#3c8a4e', oliva: '#6b7a3a', menta: '#a8e0c6',
  amarillo: '#f2c230', mostaza: '#c99a2e', naranja: '#e9782f', coral: '#f0766a', rojo: '#c8312a', vinotinto: '#6d1f2c', vino: '#6d1f2c',
  rosado: '#f2a7bd', rosa: '#f2a7bd', fucsia: '#d6338a', lila: '#b9a3d6', morado: '#6c3a8c', dorado: '#c9a23a',
}

export function colorCss(nombre: string, codigo: string): string | null {
  const hex = codigo.trim().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i)
  if (hex) return `#${hex[1]}`
  return NOMBRES[normalizar(nombre).trim()] ?? null
}
