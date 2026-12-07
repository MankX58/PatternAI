// Variantes de color de la ficha: lo que se llena solo desde el color de la tela base y la paleta de cada variante
// (muestras con nombre, HEX y uso), como las paletas del formato del taller. Lo puro se prueba en Node
// (tests/ficha/paleta.test.ts); `dibujarPaleta` pinta el PNG que va a la ranura `paleta.N` del Excel y del PDF.
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import { hexDeNombre, hexValido, luminancia } from './colorCss.ts'

type Rol = 'base' | 'comp'
type Celda = 'color' | 'codigo' | 'hilo'
type Tela = FichaDoc['variantes'][number]['base']

/** Ranura de imagen de la paleta de la variante `i`. */
export const ranuraPaleta = (i: number) => `paleta.${i}` as 'paleta.0' | 'paleta.1' | 'paleta.2'

/** Clave de procedencia de una celda de variante: `variantes.0.base.codigo`. */
export const claveCelda = (v: number, rol: Rol, k: Celda) => `variantes.${v}.${rol}.${k}`

/** HEX de una tela: su código si es un HEX o, si no, el de su nombre. */
export const hexDe = (t: Tela) => hexValido(t.codigo) ?? hexDeNombre(t.color)

const OSCURO = 0.06
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Tela principal y complementaria de la ficha (por su consumo): la complementaria es la segunda, si la hay. */
const telas = (doc: FichaDoc) => ({ principal: doc.consumo?.[0]?.material, comp: doc.consumo?.[1]?.material })

/**
 * Color de la tela complementaria según qué es: el forro, el refuerzo y la entretela vienen en pocos colores (negro con
 * una base oscura; piel o blanco con las demás) y el resto (rib, vista…) va tono a tono. La de contraste la decide la marca.
 */
export function colorComp(material: string, base: Tela): string {
  if (!base.color.trim()) return ''
  const m = material.toLowerCase()
  if (/contraste/.test(m)) return ''
  const pocos = /forro|lining/.test(m) ? 'Piel' : /refuerzo|algod|entretela|lona/.test(m) ? 'Blanco' : null
  if (!pocos) return base.color.trim()
  const hex = hexDe(base)
  if (!hex) return ''
  return luminancia(hex) < OSCURO ? 'Negro' : pocos
}

/**
 * Llena lo que se deduce del color de la tela base: su código (HEX), el hilo tono a tono y, si la ficha lleva una tela
 * complementaria, su color, código e hilo. Solo toca celdas vacías o que llenó esta misma regla (`regla`); lo que la
 * usuaria escribe queda. Devuelve el mismo doc si no hay nada que cambiar.
 */
export function completarVariantes(doc: FichaDoc): FichaDoc {
  const { comp: material } = telas(doc)
  let procedencia = { ...doc.procedencia }
  let cambio = false
  const variantes = doc.variantes.map((v, i) => {
    const n = { base: { ...v.base }, comp: { ...v.comp } }
    const poner = (rol: Rol, k: Celda, valor: string) => {
      const clave = claveCelda(i, rol, k)
      const actual = n[rol][k]
      if (procedencia[clave] === 'usuaria' || (procedencia[clave] !== 'regla' && actual !== '')) return
      if (actual === valor) return
      n[rol][k] = valor
      procedencia = valor ? { ...procedencia, [clave]: 'regla' } : Object.fromEntries(Object.entries(procedencia).filter(([c]) => c !== clave))
      cambio = true
    }
    poner('base', 'codigo', hexDeNombre(n.base.color) ?? '')
    poner('base', 'hilo', mayuscula(n.base.color.trim()))
    if (material) {
      poner('comp', 'color', colorComp(material, n.base))
      poner('comp', 'codigo', hexDeNombre(n.comp.color) ?? '')
      poner('comp', 'hilo', n.comp.color.trim() ? n.base.hilo : '')
    }
    return n
  })
  return cambio ? { ...doc, variantes, procedencia } : doc
}

export interface Muestra { nombre: string; hex: string; uso: string }
export interface Paleta { titulo: string; muestras: Muestra[] }

/**
 * Paleta de la variante `i`: tela base, complementaria e hilos con su HEX (lo que no tiene HEX no se pinta). El mismo color
 * con dos usos va una vez ("tela principal / hilo"). null si no hay nada que pintar.
 */
export function paletaDe(doc: FichaDoc, i: number, t: (k: string, o?: Record<string, unknown>) => string): Paleta | null {
  const v = doc.variantes[i]
  if (!v) return null
  const { principal, comp } = telas(doc)
  const muestras: Muestra[] = []
  const agregar = (nombre: string, hex: string | null, uso: string) => {
    if (!nombre.trim() || !hex) return
    const igual = muestras.find((m) => m.hex === hex && m.nombre.toLowerCase() === nombre.trim().toLowerCase())
    if (igual) igual.uso = igual.uso.split(' / ').includes(uso) ? igual.uso : `${igual.uso} / ${uso}`
    else muestras.push({ nombre: mayuscula(nombre.trim()), hex, uso })
  }
  agregar(v.base.color, hexDe(v.base), (principal ?? t('paleta.base')).toLowerCase())
  agregar(v.comp.color, hexDe(v.comp), (comp ?? t('paleta.comp')).toLowerCase())
  agregar(v.base.hilo, hexDeNombre(v.base.hilo), t('paleta.hilo'))
  agregar(v.comp.hilo, hexDeNombre(v.comp.hilo), t('paleta.hilo'))
  if (!muestras.length) return null
  const conPaleta = doc.variantes.filter((x) => hexDe(x.base) || hexDe(x.comp) || hexDeNombre(x.base.hilo) || hexDeNombre(x.comp.hilo)).length
  return { titulo: conPaleta === 1 ? t('paleta.unica') : t('paleta.titulo', { n: i + 1 }), muestras: muestras.slice(0, 4) }
}

// ---- Dibujo (navegador) ----
const W = 1400
const H = 640 // ≈ A12:D15 del formato (4 columnas × 4 filas de 30 pt) y la caja de la paleta en el PDF
const PAD = 26
const GAP = 22
const TINTA = '#1E1B18'
const SUAVE = '#6B635B'
const FUENTE = '"Atkinson Hyperlegible Next", Arial, sans-serif'

/**
 * PNG de la paleta: título, hasta 4 muestras con nombre, HEX y uso, y la franja con los colores. Impresa mide unos
 * 6,5 cm de ancho (1 px ≈ 0,046 mm): las letras van de 6 a 9 pt y las muestras ocupan 3 columnas si hay 3 o menos.
 */
export async function dibujarPaleta(p: Paleta): Promise<Blob> {
  await document.fonts.load(`700 40px ${FUENTE}`).catch(() => undefined)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, W, H)
  const cols = Math.max(3, p.muestras.length)
  const col = (W - 2 * PAD - (cols - 1) * GAP) / cols
  const texto = (s: string, x: number, y: number, px: number, peso: number, color: string) => {
    ctx.font = `${peso} ${px}px ${FUENTE}`
    ctx.fillStyle = color
    let r = s
    while (r.length > 1 && ctx.measureText(r).width > col) r = `${r.slice(0, -2)}…`
    ctx.fillText(r, x, y)
  }

  // El título va en el color más oscuro de la paleta si se lee bien sobre blanco, como en las paletas del taller.
  const oscuro = [...p.muestras].sort((a, b) => luminancia(a.hex) - luminancia(b.hex))[0]
  ctx.font = `700 68px ${FUENTE}`
  ctx.fillStyle = oscuro && luminancia(oscuro.hex) < 0.12 ? oscuro.hex : TINTA
  ctx.fillText(p.titulo, PAD, PAD + 58, W - 2 * PAD)

  const y0 = 108
  const alto = 210
  p.muestras.forEach((m, i) => {
    const x = PAD + i * (col + GAP)
    ctx.beginPath()
    ctx.roundRect(x, y0, col, alto, 14)
    ctx.fillStyle = m.hex
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#8F8A84'
    ctx.stroke()
    texto(m.nombre, x, y0 + alto + 62, 60, 700, TINTA)
    texto(m.hex, x, y0 + alto + 118, 52, 400, TINTA)
    // El uso puede ser largo ("licra de baño / forro de baño / hilo"): hasta dos renglones.
    ctx.font = `400 44px ${FUENTE}`
    const [l1 = '', ...resto] = `(${m.uso})`.split(' ').reduce<string[]>((ls, p) => {
      const ult = ls[ls.length - 1]
      if (ult !== undefined && ctx.measureText(`${ult} ${p}`).width <= col) ls[ls.length - 1] = `${ult} ${p}`
      else ls.push(p)
      return ls
    }, [])
    texto(l1, x, y0 + alto + 170, 44, 400, SUAVE)
    if (resto.length) texto(resto.join(' '), x, y0 + alto + 216, 44, 400, SUAVE)
  })

  // Franja con los colores en el mismo orden.
  const yf = H - PAD - 24
  const ancho = (W - 2 * PAD) / p.muestras.length
  p.muestras.forEach((m, i) => {
    ctx.fillStyle = m.hex
    ctx.fillRect(PAD + i * ancho, yf, Math.ceil(ancho), 24)
  })
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#8F8A84'
  ctx.strokeRect(PAD, yf, W - 2 * PAD, 24)

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
  if (!blob) throw new Error('png')
  return blob
}
