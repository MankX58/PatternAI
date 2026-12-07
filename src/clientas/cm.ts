// Medidas escritas en cm (con coma) y guardadas en mm, como las usa el molde.
export const aCm = (mm?: number) => (mm === undefined ? '' : String(mm / 10).replace('.', ','))
/** cm escritos → mm; vacío = sin medida; fuera de 1–300 cm = inválido. */
export function aMm(cm: Record<string, string>): Record<string, number> | undefined {
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(cm)) {
    if (!v.trim()) continue
    const n = Number(v.replace(',', '.'))
    if (!(n >= 1 && n <= 300)) return undefined
    out[k] = Math.round(n * 10)
  }
  return out
}
export const enCm = (mm: Record<string, number>) => Object.fromEntries(Object.entries(mm).map(([k, v]) => [k, aCm(v)]))

/** Qué tiene mal una medida escrita (UI_AUDIT CL-01), con una sugerencia si parece escrita en mm ("900" → 90). */
export function revisarCm(v: string): { tipo: 'formato' | 'alta' | 'baja'; sugerencia?: string } | undefined {
  if (!v.trim()) return undefined
  const n = Number(v.replace(',', '.'))
  if (Number.isNaN(n)) return { tipo: 'formato' }
  if (n > 300) return n / 10 <= 300 ? { tipo: 'alta', sugerencia: aCm(Math.round(n)) } : { tipo: 'alta' }
  if (n < 1) return { tipo: 'baja' }
  return undefined
}
