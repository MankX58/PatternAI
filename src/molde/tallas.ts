// Tallas del molde. Las medidas salen de @freesewing/models (MIT): 10 juegos de dama y 10 de caballero.
// Su número es el contorno de cuello en cm, no una talla comercial; por eso la UI rotula por medidas.
// Las tallas estándar (XS…3XL) son una equivalencia aproximada: cada letra usa el juego de muestra
// cuyo busto o pecho queda más cerca del centro de esa talla en tablas comerciales comunes.
// ponytail: tabla de tallas propia de la marca (letras y números 6–16) en la Fase 3, con la modista.
import * as modelos from '@freesewing/models'

export interface Talla {
  id: string
  grupo: 'dama' | 'caballero'
  /** Talla estándar (S, M, L…) si es una equivalencia; sin letra = juego de muestra de FreeSewing. */
  letra?: string
  /** Medidas en mm. */
  medidas: Record<string, number>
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

export const TALLAS: Talla[] = [
  ...estandar('dama'),
  ...estandar('caballero'),
  ...NUM_DAMA.map((n) => ({ id: `dama-${n}`, grupo: 'dama' as const, medidas: dama(n) })),
  ...NUM_CABALLERO.map((n) => ({ id: `caballero-${n}`, grupo: 'caballero' as const, medidas: caballero(n) })),
]

export const tallaPorDefecto = (publico: string) => (publico === 'hombre' ? 'caballero-M' : 'dama-M')

/** Medidas que rotulan cada talla, en cm. */
export const rotulo = (t: Talla) => ({
  letra: t.letra ?? '',
  pecho: Math.round((t.medidas.chest ?? 0) / 10),
  cintura: Math.round((t.medidas.waist ?? 0) / 10),
  cadera: Math.round((t.medidas.seat ?? 0) / 10),
})
