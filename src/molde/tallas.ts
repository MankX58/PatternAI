// Tallas de muestra de FreeSewing (@freesewing/models, MIT). Su número es el contorno de cuello en cm,
// no una talla EU ni CO: la UI las muestra por busto o pecho, cintura y cadera.
// ponytail: tabla de tallas de la marca (S/M/L, 6–16) en la Fase 3, con la modista.
import * as modelos from '@freesewing/models'

export interface Talla {
  id: string
  grupo: 'dama' | 'caballero'
  /** Medidas en mm. */
  medidas: Record<string, number>
}

const NUM_DAMA = [28, 30, 32, 34, 36, 38, 40, 42, 44, 46]
const NUM_CABALLERO = [32, 34, 36, 38, 40, 42, 44, 46, 48, 50]
const m = modelos as unknown as Record<string, Record<string, number>>

export const TALLAS: Talla[] = [
  ...NUM_DAMA.map((n) => ({ id: `dama-${n}`, grupo: 'dama' as const, medidas: m[`cisFemaleAdult${n}`] ?? {} })),
  ...NUM_CABALLERO.map((n) => ({ id: `caballero-${n}`, grupo: 'caballero' as const, medidas: m[`cisMaleAdult${n}`] ?? {} })),
]

export const tallaPorDefecto = (publico: string) => (publico === 'hombre' ? 'caballero-38' : 'dama-36')

/** Medidas que rotulan cada talla, en cm. */
export const rotulo = (t: Talla) => ({
  pecho: Math.round((t.medidas.chest ?? 0) / 10),
  cintura: Math.round((t.medidas.waist ?? 0) / 10),
  cadera: Math.round((t.medidas.seat ?? 0) / 10),
})
