// Tallas del molde. Las medidas salen de @freesewing/models (MIT): 10 juegos de dama y 10 de caballero.
// Su número es el contorno de cuello en cm, no una talla comercial; por eso la UI rotula por medidas.
// Las tallas estándar (XS…3XL) son una equivalencia aproximada: cada letra usa el juego de muestra
// cuyo busto o pecho queda más cerca del centro de esa talla en tablas comerciales comunes.
// La marca puede tener su propia tabla de tallas (4c, `tallasDe`): reemplaza las estándar de su línea.
import * as modelos from '@freesewing/models'
import type { TablaTallas } from '../../shared/schemas/marca.ts'

export interface Talla {
  id: string
  grupo: 'dama' | 'caballero'
  /** Talla estándar (S, M, L…). */
  letra: string
  /** Medidas en mm. */
  medidas: Record<string, number>
  /** De la tabla de tallas de la marca (4c). */
  marca?: boolean
}

const NUM_DAMA = [28, 30, 32, 34, 36, 38, 40, 42, 44, 46]
const NUM_CABALLERO = [32, 34, 36, 38, 40, 42, 44, 46, 48, 50]
const m = modelos as unknown as Record<string, Record<string, number>>
const dama = (n: number) => m[`cisFemaleAdult${n}`] ?? {}
const caballero = (n: number) => m[`cisMaleAdult${n}`] ?? {}

/** Centro de busto (dama) o pecho (caballero) de cada talla, en cm. */
const CENTRO = {
  dama: { XS: 82, S: 88, M: 94, L: 100, XL: 106, XXL: 114, '3XL': 120 },
  caballero: { XS: 84, S: 90, M: 96, L: 102, XL: 108, XXL: 116, '3XL': 124 },
} as const

const masCercano = (grupo: 'dama' | 'caballero', cm: number) => {
  const nums = grupo === 'dama' ? NUM_DAMA : NUM_CABALLERO
  const med = grupo === 'dama' ? dama : caballero
  return nums.reduce((a, b) => (Math.abs((med(b).chest ?? 0) / 10 - cm) < Math.abs((med(a).chest ?? 0) / 10 - cm) ? b : a))
}

const estandar = (grupo: 'dama' | 'caballero'): Talla[] =>
  Object.entries(CENTRO[grupo]).map(([letra, cm]) => ({
    id: `${grupo}-${letra}`,
    grupo,
    letra,
    medidas: (grupo === 'dama' ? dama : caballero)(masCercano(grupo, cm)),
  }))

// Solo las tallas estándar: mostrar también los juegos de muestra repetiría las mismas medidas con otro nombre.
// Para otra talla, la usuaria cambia las medidas (medidas propias).
export const TALLAS: Talla[] = [...estandar('dama'), ...estandar('caballero')]

export const tallaPorDefecto = (publico: string) => (publico === 'hombre' ? 'caballero-M' : 'dama-M')

/** Medidas que rotulan cada talla, en cm. */
export const rotulo = (t: Talla) => ({
  letra: t.letra,
  pecho: Math.round((t.medidas.chest ?? 0) / 10),
  cintura: Math.round((t.medidas.waist ?? 0) / 10),
  cadera: Math.round((t.medidas.seat ?? 0) / 10),
})

/**
 * Tallas con la tabla de la marca (4c): las de su línea reemplazan a las estándar, en el orden de la tabla. Cada una
 * parte del juego de muestra más cercano por busto o pecho (o de la estándar con su mismo nombre) y toma encima las
 * medidas que escribió la marca; las demás medidas del molde salen de esa muestra.
 */
export function tallasDe(tabla?: TablaTallas): Talla[] {
  if (!tabla?.tallas.length) return TALLAS
  const grupo = tabla.linea
  const vistas = new Set<string>()
  const propias: Talla[] = []
  for (const x of tabla.tallas) {
    if (vistas.has(x.nombre)) continue
    vistas.add(x.nombre)
    const escritas = Object.fromEntries(Object.entries(x.medidas).filter((e): e is [string, number] => typeof e[1] === 'number'))
    const muestra = escritas.chest
      ? (grupo === 'dama' ? dama : caballero)(masCercano(grupo, escritas.chest / 10))
      : TALLAS.find((y) => y.grupo === grupo && y.letra === x.nombre.toUpperCase())?.medidas ?? TALLAS.find((y) => y.id === `${grupo}-M`)?.medidas ?? {}
    propias.push({ id: `${grupo}-${x.nombre}`, grupo, letra: x.nombre, medidas: { ...muestra, ...escritas }, marca: true })
  }
  return [...propias, ...TALLAS.filter((y) => y.grupo !== grupo)]
}

/** La talla con ese id; si la lista ya no la tiene (la marca cambió su tabla), la del medio de su línea. */
export function buscarTalla(lista: Talla[], id: string): Talla | undefined {
  const exacta = lista.find((x) => x.id === id)
  if (exacta) return exacta
  const linea = lista.filter((x) => x.grupo === (id.startsWith('caballero') ? 'caballero' : 'dama'))
  return linea.find((x) => x.letra === 'M') ?? linea[Math.floor((linea.length - 1) / 2)] ?? lista[0]
}
