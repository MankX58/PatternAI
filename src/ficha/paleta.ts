// Variantes de color de la ficha: lo que se llena solo desde el color de la tela base y la paleta de cada variante
// (muestras con nombre, HEX y uso), como las paletas del formato del taller. Lo puro se prueba en Node
// (tests/ficha/paleta.test.ts); `dibujarPaleta` pinta el PNG que va a la ranura `paleta.N` del Excel y del PDF.
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import { hexCompleto, hexDeNombre, hexValido, luminancia, nombreDeHex } from './colorCss.ts'

type Rol = 'base' | 'comp'
type Celda = 'color' | 'codigo' | 'hilo'
type Variante = FichaDoc['variantes'][number]
type Tela = Variante['base']
export type ColorDegradado = NonNullable<Variante['degradado']>[number]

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

/** El degradado de la variante, si tiene al menos dos colores. */
export const degradadoDe = (v: Variante) => (v.degradado && v.degradado.length >= 2 ? v.degradado : undefined)

const unir = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : (xs[0] ?? ''))

/** Lo que dicen las celdas de la tela base de un degradado: "Degradado morado, negro y rojo vino" y sus HEX. */
export function textosDegradado(d: ColorDegradado[]): { color: string; codigo: string } {
  const nombres = d.map((c) => c.nombre.trim().toLowerCase()).filter(Boolean)
  const largos = [`Degradado ${unir(nombres)}`, `Degradado ${unir([nombres[0] ?? '', nombres[nombres.length - 1] ?? ''])}`, 'Degradado']
  const hex = d.map((c) => c.hex.toUpperCase())
  const codigo = hex.join(' ')
  return { color: largos.find((s) => s.length <= 40) ?? 'Degradado', codigo: codigo.length <= 30 ? codigo : `${hex[0]} … ${hex[hex.length - 1]}` }
}

/**
 * El tono de la tela base, para el hilo y las telas que van tono a tono (nombre y HEX), y su color más claro (para saber
 * si un forro negro se transparenta). En un degradado, el tono es su color más oscuro.
 */
function tonoDe(v: Variante): { nombre: string; hex: string | null; claro: string | null } {
  const d = degradadoDe(v)
  if (!d) return { nombre: v.base.color.trim(), hex: hexDe(v.base), claro: hexDe(v.base) }
  const orden = [...d].sort((a, b) => luminancia(a.hex) - luminancia(b.hex))
  const oscuro = orden[0] as ColorDegradado
  return { nombre: oscuro.nombre.trim(), hex: oscuro.hex.toUpperCase(), claro: (orden[orden.length - 1] as ColorDegradado).hex.toUpperCase() }
}

/**
 * Color de la tela complementaria según qué es: el forro, el refuerzo y la entretela vienen en pocos colores (negro si
 * hasta lo más claro de la base es oscuro; piel o blanco con las demás) y el resto (rib, vista…) va tono a tono. La de
 * contraste la decide la marca.
 */
export function colorComp(material: string, tono: string, claro: string | null): string {
  if (!tono) return ''
  const m = material.toLowerCase()
  if (/contraste/.test(m)) return ''
  const pocos = /forro|lining/.test(m) ? 'Piel' : /refuerzo|algod|entretela|lona/.test(m) ? 'Blanco' : null
  if (!pocos) return tono
  if (!claro) return ''
  return luminancia(claro) < OSCURO ? 'Negro' : pocos
}

/**
 * Llena lo que se deduce del color de la tela base: su código (HEX), el hilo tono a tono y, si la ficha lleva una tela
 * complementaria, su color, código e hilo. Un código escrito (en Color o en Código, "#F54927") queda como código y el
 * color toma el nombre más parecido; un degradado llena la tela base con sus colores. Solo toca celdas vacías o que llenó
 * esta misma regla (`regla`); lo que la usuaria escribe queda. Devuelve el mismo doc si no hay nada que cambiar.
 */
export function completarVariantes(doc: FichaDoc): FichaDoc {
  const { comp: material } = telas(doc)
  let procedencia = { ...doc.procedencia }
  let cambio = false
  const variantes = doc.variantes.map((v, i) => {
    const n: Variante = { ...v, base: { ...v.base }, comp: { ...v.comp } }
    const de = (rol: Rol, k: Celda) => procedencia[claveCelda(i, rol, k)]
    const marcar = (rol: Rol, k: Celda, valor: string, p: 'regla' | 'usuaria') => {
      const clave = claveCelda(i, rol, k)
      n[rol][k] = valor
      procedencia = valor ? { ...procedencia, [clave]: p } : Object.fromEntries(Object.entries(procedencia).filter(([c]) => c !== clave))
      cambio = true
    }
    const poner = (rol: Rol, k: Celda, valor: string) => {
      const actual = n[rol][k]
      if (de(rol, k) === 'usuaria' || (de(rol, k) !== 'regla' && actual !== '')) return
      if (actual !== valor) marcar(rol, k, valor, 'regla')
    }
    const deg = degradadoDe(n)
    for (const rol of ['base', 'comp'] as const) {
      // Un código escrito en la celda del color pasa a la del código (es lo que la usuaria dijo) y el color se nombra.
      const enColor = !(rol === 'base' && deg) && hexCompleto(n[rol].color)
      if (enColor) {
        marcar(rol, 'codigo', enColor, 'usuaria')
        marcar(rol, 'color', '', 'regla')
      }
    }
    // Código que no salió de esta regla (escrito o de una foto) → nombre del color más parecido.
    const propio = (rol: Rol) => (de(rol, 'codigo') === 'regla' ? null : hexCompleto(n[rol].codigo))

    if (deg) {
      const { color, codigo } = textosDegradado(deg)
      poner('base', 'color', color)
      poner('base', 'codigo', codigo)
    } else {
      const hex = propio('base')
      poner('base', 'color', hex ? nombreDeHex(hex) : '') // '' solo borra un nombre que puso esta regla
      poner('base', 'codigo', hexDeNombre(n.base.color) ?? '')
    }
    const tono = tonoDe(n)
    poner('base', 'hilo', mayuscula(tono.nombre))
    if (material) {
      const hex = propio('comp')
      poner('comp', 'color', hex ? nombreDeHex(hex) : colorComp(material, tono.nombre, tono.claro))
      // Tono a tono: el mismo HEX de la base, aunque el nombre de la tabla sea otro.
      poner('comp', 'codigo', n.comp.color.trim() && n.comp.color.trim() === tono.nombre ? (tono.hex ?? '') : (hexDeNombre(n.comp.color) ?? ''))
      poner('comp', 'hilo', n.comp.color.trim() ? n.base.hilo : '')
    }
    return n
  })
  return cambio ? { ...doc, variantes, procedencia } : doc
}

/** Nombre y HEX de un hilo: el tono a tono lleva el HEX de la tela; uno escrito como código ("#B9B9BE") se nombra. */
function hiloDe(s: string, tono: ReturnType<typeof tonoDe>): readonly [string, string | null] {
  const hex = hexCompleto(s)
  if (hex) return [nombreDeHex(hex), hex]
  return [s, s.trim().toLowerCase() === tono.nombre.toLowerCase() && tono.hex ? tono.hex : hexDeNombre(s)]
}

export interface Muestra { nombre: string; hex: string; uso: string }
/** `degradado`: cuántas de las primeras muestras forman el degradado (la franja las funde). */
export interface Paleta { titulo: string; muestras: Muestra[]; degradado?: number }

/**
 * Paleta de la variante `i`: tela base, complementaria e hilos con su HEX (lo que no tiene HEX no se pinta). El mismo color
 * con dos usos va una vez ("tela principal / hilo"). null si no hay nada que pintar.
 */
export function paletaDe(doc: FichaDoc, i: number, t: (k: string, o?: Record<string, unknown>) => string): Paleta | null {
  const v = doc.variantes[i]
  if (!v) return null
  const { principal, comp } = telas(doc)
  const tono = tonoDe(v)
  const deg = degradadoDe(v)
  const muestras: Muestra[] = []
  const agregar = (nombre: string, hex: string | null, uso: string) => {
    if (!nombre.trim() || !hex) return
    const igual = muestras.find((m) => m.hex === hex && m.nombre.toLowerCase() === nombre.trim().toLowerCase())
    if (igual) igual.uso = igual.uso.split(' / ').includes(uso) ? igual.uso : `${igual.uso} / ${uso}`
    else muestras.push({ nombre: mayuscula(nombre.trim()), hex, uso })
  }
  if (deg) deg.forEach((c) => agregar(c.nombre, c.hex.toUpperCase(), t('paleta.degradado')))
  else agregar(v.base.color, hexDe(v.base), (principal ?? t('paleta.base')).toLowerCase())
  const enDegradado = muestras.length
  agregar(v.comp.color, hexDe(v.comp), (comp ?? t('paleta.comp')).toLowerCase())
  agregar(...hiloDe(v.base.hilo, tono), t('paleta.hilo'))
  agregar(...hiloDe(v.comp.hilo, tono), t('paleta.hilo'))
  if (!muestras.length) return null
  const pinta = (x: Variante) => degradadoDe(x) || hexDe(x.base) || hexDe(x.comp) || hiloDe(x.base.hilo, tonoDe(x))[1] || hiloDe(x.comp.hilo, tonoDe(x))[1]
  const conPaleta = doc.variantes.filter(pinta).length
  return {
    titulo: conPaleta === 1 ? t('paleta.unica') : t('paleta.titulo', { n: i + 1 }),
    muestras: muestras.slice(0, 5),
    ...(deg ? { degradado: Math.min(enDegradado, 5) } : {}),
  }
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
 * PNG de la paleta: título, hasta 5 muestras con nombre, HEX y uso, y la franja con los colores (los del degradado,
 * fundidos). Impresa mide unos 6,5 cm de ancho (1 px ≈ 0,046 mm): las letras van de 6 a 9 pt (un poco menos con 5
 * muestras) y las muestras ocupan 3 columnas si hay 3 o menos.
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
  const k = cols > 4 ? 0.82 : 1 // con 5 muestras, letras algo menores para que quepan los nombres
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
    texto(m.nombre, x, y0 + alto + 62, 60 * k, 700, TINTA)
    texto(m.hex, x, y0 + alto + 118, 52 * k, 400, TINTA)
    // El uso puede ser largo ("licra de baño / forro de baño / hilo"): hasta dos renglones.
    ctx.font = `400 ${44 * k}px ${FUENTE}`
    const [l1 = '', ...resto] = `(${m.uso})`.split(' ').reduce<string[]>((ls, p) => {
      const ult = ls[ls.length - 1]
      if (ult !== undefined && ctx.measureText(`${ult} ${p}`).width <= col) ls[ls.length - 1] = `${ult} ${p}`
      else ls.push(p)
      return ls
    }, [])
    texto(l1, x, y0 + alto + 170, 44 * k, 400, SUAVE)
    if (resto.length) texto(resto.join(' '), x, y0 + alto + 216, 44 * k, 400, SUAVE)
  })

  // Franja con los colores en el mismo orden; los del degradado, fundidos de uno a otro.
  const yf = H - PAD - 24
  const ancho = (W - 2 * PAD) / p.muestras.length
  const nd = p.degradado ?? 0
  if (nd >= 2) {
    const g = ctx.createLinearGradient(PAD, 0, PAD + nd * ancho, 0)
    p.muestras.slice(0, nd).forEach((m, i) => g.addColorStop(i / (nd - 1), m.hex))
    ctx.fillStyle = g
    ctx.fillRect(PAD, yf, Math.ceil(nd * ancho), 24)
  }
  p.muestras.forEach((m, i) => {
    if (nd >= 2 && i < nd) return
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
