// Búsqueda del catálogo sin IA: texto (sin tildes, con sinónimos y plurales) + facetas con conteo.
// ponytail: en memoria sobre ~70 presets; pasar a Postgres (trigram) cuando haya presets de cada marca en la BD.
import type { Preset } from '../../scripts/catalog.ts'

export type { Preset }

export interface Filtros {
  q: string
  tipo?: string
  publico?: string
  tela?: string
  dificultadMax?: number
}

const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'para', 'con', 'y', 'en', 'un', 'una', 'a'])

export const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const raiz = (w: string) => (w.length > 4 && w.endsWith('es') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)

const palabras = (s: string) =>
  normalizar(s)
    .split(/[^a-z0-9ñ]+/)
    .filter((w) => w && !VACIAS.has(w))
    .map(raiz)

/** Campos con su peso: el nombre y los sinónimos pesan más que la descripción. */
function campos(p: Preset, tipoNombre: (t: string) => string): [string[], number][] {
  return [
    [palabras(`${p.nombre} ${p.slug}`), 5],
    [palabras(p.sinonimos.join(' ')), 4],
    [palabras(tipoNombre(p.tipo)), 4],
    [palabras(p.nombreOriginal), 2],
    [palabras(p.descripcion), 1],
  ]
}

function puntaje(p: Preset, q: string, tipoNombre: (t: string) => string): number {
  const tokens = palabras(q)
  if (!tokens.length) return 1
  const cs = campos(p, tipoNombre)
  let total = 0
  for (const t of tokens) {
    let mejor = 0
    for (const [ws, peso] of cs) if (ws.some((w) => w === t || (t.length >= 3 && w.startsWith(t)))) mejor = Math.max(mejor, peso)
    if (!mejor) return 0 // cada palabra de la búsqueda tiene que aparecer en algún campo
    total += mejor
  }
  const frase = normalizar(q).trim()
  if ([p.nombre, tipoNombre(p.tipo), ...p.sinonimos].some((s) => normalizar(s).includes(frase))) total += 10
  return total
}

const pasa = (p: Preset, f: Filtros, sin?: keyof Filtros) =>
  (sin === 'tipo' || !f.tipo || p.tipo === f.tipo) &&
  (sin === 'publico' || !f.publico || p.publico === f.publico) &&
  (sin === 'tela' || !f.tela || p.tela === f.tela) &&
  (sin === 'dificultadMax' || !f.dificultadMax || p.dificultad <= f.dificultadMax)

export function buscar(presets: Preset[], f: Filtros, tipoNombre: (t: string) => string = (t) => t) {
  const conTexto = presets.map((p, i) => ({ p, i, s: puntaje(p, f.q, tipoNombre) })).filter((x) => x.s > 0)
  const resultados = conTexto
    .filter((x) => pasa(x.p, f))
    .sort((a, b) => b.s - a.s || a.i - b.i) // empate: el orden del catálogo (por tipo de prenda)
    .map((x) => x.p)
  // Conteo de cada faceta con los demás filtros aplicados (así se ve cuántos quedarían al elegirla).
  const contar = (k: 'tipo' | 'publico' | 'tela') => {
    const c: Record<string, number> = {}
    for (const { p } of conTexto) if (pasa(p, f, k)) c[p[k]] = (c[p[k]] ?? 0) + 1
    return c
  }
  return { resultados, facetas: { tipo: contar('tipo'), publico: contar('publico'), tela: contar('tela') } }
}
