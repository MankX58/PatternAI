// Tizada (marcada) automática: acomoda las piezas del molde sobre la tela por su contorno real, para saber
// cuánta tela gasta cada prenda. Puro (se prueba en Node): lee los trazos del SVG del molde, los pasa a una
// cuadrícula de 5 mm y los tiende de abajo hacia arriba y de izquierda a derecha (bottom-left), la pieza más
// grande primero. Las piezas no se giran 90°: el hilo va siempre a lo largo de la tela (solo 180°, o nada si
// la tela tiene pelo o un estampado con sentido).
// Coordenadas del cálculo: x = a lo ancho de la tela, y = a lo largo. La pantalla la dibuja acostada.
import type { Corte, Pieza } from './motor.ts'

export type Pt = [number, number]
/** Un trazo del contorno (en mm). `margen` = es el margen de costura (no marca el doblez). */
export interface Trazo { puntos: Pt[]; margen: boolean }

/** Tamaño de la cuadrícula en mm. */
export const CELDA = 5

export interface Forma {
  /** Trazos en mm, con la esquina de la forma en (0, 0). */
  trazos: Pt[][]
  /** Tamaño en celdas. */
  w: number
  h: number
  /** Por fila, la primera y la última celda ocupada (`-1` = fila vacía): [a0, b0, a1, b1, …]. */
  filas: number[]
  /** Área aproximada de la pieza en mm². */
  area: number
}

const num = /-?\d*\.?\d+(?:e-?\d+)?/gi

/** Trazos de un `d` de SVG (M, L, C y Z absolutos, como los escribe FreeSewing); las curvas en 8 tramos. */
export function puntosDe(d: string): Pt[][] {
  const out: Pt[][] = []
  let actual: Pt[] = []
  for (const [, cmd, resto] of d.matchAll(/([MLCZmlcz])([^MLCZmlcz]*)/g)) {
    const n = (resto?.match(num) ?? []).map(Number)
    const ultimo = actual[actual.length - 1]
    if (cmd === 'M' || cmd === 'm') {
      if (actual.length > 1) out.push(actual)
      actual = []
      for (let i = 0; i + 1 < n.length; i += 2) actual.push([n[i] ?? 0, n[i + 1] ?? 0])
    } else if (cmd === 'L' || cmd === 'l') {
      for (let i = 0; i + 1 < n.length; i += 2) actual.push([n[i] ?? 0, n[i + 1] ?? 0])
    } else if ((cmd === 'C' || cmd === 'c') && ultimo) {
      let p0 = ultimo
      for (let i = 0; i + 5 < n.length; i += 6) {
        const [x1, y1, x2, y2, x3, y3] = n.slice(i, i + 6) as [number, number, number, number, number, number]
        for (let k = 1; k <= 8; k++) {
          const t = k / 8
          const u = 1 - t
          actual.push([u * u * u * p0[0] + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * p0[1] + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3])
        }
        p0 = [x3, y3]
      }
    } else if ((cmd === 'Z' || cmd === 'z') && actual[0]) {
      actual.push(actual[0])
    }
  }
  if (actual.length > 1) out.push(actual)
  return out
}

/**
 * Contorno de cada pieza en mm del molde: los trazos de tela, forro y entretela (con su margen) del grupo de la pieza,
 * con los `translate` de la pieza y de su parte. Las líneas de ayuda no cuentan.
 */
export function trazosDe(svg: string, piezas: Pieza[]): Map<string, Trazo[]> {
  const ids = new Set(piezas.map((p) => p.id))
  const r = new Map<string, Trazo[]>()
  let pieza: string | undefined
  let [sx, sy, px, py] = [0, 0, 0, 0]
  for (const m of svg.matchAll(/<g id="([^"]+)"\s+transform="translate\(([-\d.e]+),\s*([-\d.e]+)\)"|<path\b([^>]*)>/g)) {
    if (m[1]) {
      if (m[1].includes('-part-')) [px, py] = [Number(m[2]), Number(m[3])]
      else if (m[1].includes('stack-')) {
        pieza = ids.has(m[1]) ? m[1] : undefined
        ;[sx, sy, px, py] = [Number(m[2]), Number(m[3]), 0, 0]
      }
      continue
    }
    if (!pieza) continue
    const attrs = m[4] ?? ''
    const clase = /class="([^"]*)"/.exec(attrs)?.[1] ?? ''
    const d = /\sd="([^"]*)"/.exec(attrs)?.[1]
    if (!d || !/\b(fabric|lining|interfacing)\b/.test(clase) || /\bhelp\b/.test(clase)) continue
    const lista = r.get(pieza) ?? []
    for (const puntos of puntosDe(d)) lista.push({ puntos: puntos.map(([x, y]) => [x + sx + px, y + sy + py]), margen: /\bsa\b/.test(clase) })
    r.set(pieza, lista)
  }
  return r
}

export type Lado = 'izq' | 'der' | 'arr' | 'aba'

/**
 * Lado del doblez de una pieza "al doblez": el borde de la caja donde el contorno (sin margen) corre recto más largo.
 * Por el doblez no hay margen de costura, así que es el único borde de la caja que toca el contorno.
 * ponytail: heurística; el cutlist de FreeSewing trae los puntos del doblez si un día hace falta exacto.
 */
export function ladoDoblez(trazos: Trazo[]): Lado {
  const todos = trazos.flatMap((t) => t.puntos)
  const minX = Math.min(...todos.map((p) => p[0]))
  const maxX = Math.max(...todos.map((p) => p[0]))
  const minY = Math.min(...todos.map((p) => p[1]))
  const maxY = Math.max(...todos.map((p) => p[1]))
  const largo: Record<Lado, number> = { izq: 0, der: 0, arr: 0, aba: 0 }
  const cerca = (a: number, b: number) => Math.abs(a - b) < 0.5
  for (const t of trazos) {
    if (t.margen) continue
    for (let i = 1; i < t.puntos.length; i++) {
      const [x0, y0] = t.puntos[i - 1] ?? [0, 0]
      const [x1, y1] = t.puntos[i] ?? [0, 0]
      const l = Math.hypot(x1 - x0, y1 - y0)
      if (cerca(x0, minX) && cerca(x1, minX)) largo.izq += l
      if (cerca(x0, maxX) && cerca(x1, maxX)) largo.der += l
      if (cerca(y0, minY) && cerca(y1, minY)) largo.arr += l
      if (cerca(y0, maxY) && cerca(y1, maxY)) largo.aba += l
    }
  }
  return (Object.entries(largo) as [Lado, number][]).reduce((a, b) => (b[1] > a[1] ? b : a))[0]
}

const mapear = (t: Pt[][], f: (p: Pt) => Pt) => t.map((s) => s.map(f))
export const espejo = (t: Pt[][]) => mapear(t, ([x, y]) => [-x, y])
export const girar180 = (t: Pt[][]) => mapear(t, ([x, y]) => [-x, -y])
export const voltear = (t: Pt[][]) => mapear(t, ([x, y]) => [x, -y])
export const girar90 = (t: Pt[][]) => mapear(t, ([x, y]) => [-y, x])
export const alSesgo = (t: Pt[][]) => mapear(t, ([x, y]) => [(x - y) / Math.SQRT2, (x + y) / Math.SQRT2])

/** La pieza entera: la mitad y su reflejo por el doblez. */
export function desplegar(t: Pt[][], lado: Lado): Pt[][] {
  const xs = t.flat().map((p) => p[0])
  const ys = t.flat().map((p) => p[1])
  const eje = lado === 'izq' ? Math.min(...xs) : lado === 'der' ? Math.max(...xs) : lado === 'arr' ? Math.min(...ys) : Math.max(...ys)
  const reflejo = lado === 'izq' || lado === 'der' ? mapear(t, ([x, y]) => [2 * eje - x, y]) : mapear(t, ([x, y]) => [x, 2 * eje - y])
  return [...t, ...reflejo]
}

/** Pasa los trazos a la cuadrícula: el borde marca sus celdas y lo que el borde encierra se rellena. */
export function forma(trazos: Pt[][], celda = CELDA): Forma {
  const todos = trazos.flat()
  const minX = Math.min(...todos.map((p) => p[0]))
  const minY = Math.min(...todos.map((p) => p[1]))
  const norm = mapear(trazos, ([x, y]) => [x - minX, y - minY])
  const w = Math.floor(Math.max(...norm.flat().map((p) => p[0])) / celda) + 1
  const h = Math.floor(Math.max(...norm.flat().map((p) => p[1])) / celda) + 1
  // Cuadrícula con una celda de aire alrededor para rellenar el exterior desde la esquina.
  const W = w + 2
  const H = h + 2
  const g = new Uint8Array(W * H) // 1 = borde, 2 = exterior
  for (const s of norm)
    for (let i = 1; i < s.length; i++) {
      const [x0, y0] = s[i - 1] ?? [0, 0]
      const [x1, y1] = s[i] ?? [0, 0]
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (celda / 3)) + 1
      for (let k = 0; k <= n; k++) {
        const t = k / n
        g[(Math.floor((y0 + (y1 - y0) * t) / celda) + 1) * W + Math.floor((x0 + (x1 - x0) * t) / celda) + 1] = 1
      }
    }
  const pila = [0]
  g[0] = 2
  while (pila.length) {
    const i = pila.pop() ?? 0
    const x = i % W
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
      if (j >= 0 && j < g.length && g[j] === 0) {
        g[j] = 2
        pila.push(j)
      }
  }
  const filas: number[] = []
  let borde = 0
  let dentro = 0
  for (let r = 0; r < h; r++) {
    let a = -1
    let b = -1
    for (let c = 0; c < w; c++) {
      const v = g[(r + 1) * W + c + 1]
      if (v === 2) continue
      if (v === 1) borde++
      else dentro++
      if (a < 0) a = c
      b = c
    }
    filas.push(a, b)
  }
  return { trazos: norm, w, h, filas, area: (dentro + borde / 2) * celda * celda }
}

/** Una pieza por tender: sus formas posibles (la primera y sus giros permitidos); `pegada` = va contra el doblez de la tela (x = 0). */
export interface Item<R = unknown> { formas: Forma[]; pegada?: boolean; ref: R }
export interface Puesta<R = unknown> { ref: R; forma: Forma; x: number; y: number }

/** Mesa de corte en celdas: por fila, cuántas celdas libres hay seguidas desde cada columna. */
export class Mesa {
  readonly ancho: number
  private filas: Int32Array[] = []
  largo = 0
  constructor(ancho: number) {
    this.ancho = ancho
  }

  /** -1 si la forma cabe con su esquina en (x, y); si no, la siguiente x que vale la pena probar. */
  cabe(f: Forma, x: number, y: number): number {
    for (let r = 0; r < f.h; r++) {
      const a = f.filas[2 * r] ?? -1
      if (a < 0) continue
      const fila = this.filas[y + r]
      if (!fila) continue
      const libre = fila[x + a] ?? 0
      if (libre < (f.filas[2 * r + 1] ?? -1) - a + 1) return x + libre + 1
    }
    return -1
  }

  poner(f: Forma, x: number, y: number) {
    for (let r = 0; r < f.h; r++) {
      const a = f.filas[2 * r] ?? -1
      if (a < 0) continue
      let fila = this.filas[y + r]
      if (!fila) {
        fila = new Int32Array(this.ancho)
        for (let c = 0; c < this.ancho; c++) fila[c] = this.ancho - c
        this.filas[y + r] = fila
      }
      for (let c = x + a, fin = x + (f.filas[2 * r + 1] ?? -1); c <= fin; c++) fila[c] = 0
      for (let c = this.ancho - 1; c >= 0; c--) if (fila[c] !== 0) fila[c] = c + 1 < this.ancho ? (fila[c + 1] ?? 0) + 1 : 1
    }
    this.largo = Math.max(this.largo, y + f.h)
  }

  /** El primer sitio libre, de arriba abajo y de izquierda a derecha. */
  buscar(f: Forma, pegada = false): { x: number; y: number } | undefined {
    if (f.w > this.ancho) return undefined
    for (let y = 0; ; y++) {
      for (let x = 0; x <= this.ancho - f.w; ) {
        const s = this.cabe(f, x, y)
        if (s < 0) return { x, y }
        if (pegada) break
        x = Math.max(x + 1, s)
      }
    }
  }
}

/**
 * Tiende las piezas en una tela de `ancho` celdas. Prueba tres órdenes (por área, por alto y por ancho, de mayor a menor)
 * y se queda con la tizada más corta.
 */
export function tender<R>(items: Item<R>[], ancho: number): { puestas: Puesta<R>[]; largo: number; sinLugar: R[] } {
  // ponytail: con muchas piezas (un lote grande) solo el orden por área, para no pasar de un segundo.
  const ordenes = [(f?: Forma) => f?.area ?? 0, (f?: Forma) => f?.h ?? 0, (f?: Forma) => f?.w ?? 0].slice(0, items.length > 60 ? 1 : 3)
  let mejor: { puestas: Puesta<R>[]; largo: number; sinLugar: R[] } | undefined
  for (const clave of ordenes) {
    const mesa = new Mesa(ancho)
    const puestas: Puesta<R>[] = []
    const sinLugar: R[] = []
    for (const it of [...items].sort((a, b) => clave(b.formas[0]) - clave(a.formas[0]))) {
      let elegido: Puesta<R> | undefined
      for (const f of it.formas) {
        const p = mesa.buscar(f, it.pegada)
        if (p && (!elegido || p.y < elegido.y || (p.y === elegido.y && p.x < elegido.x))) elegido = { ref: it.ref, forma: f, ...p }
      }
      if (!elegido) {
        sinLugar.push(it.ref)
        continue
      }
      mesa.poner(elegido.forma, elegido.x, elegido.y)
      puestas.push(elegido)
    }
    if (!mejor || sinLugar.length < mejor.sinLugar.length || (sinLugar.length === mejor.sinLugar.length && mesa.largo < mejor.largo)) mejor = { puestas, largo: mesa.largo, sinLugar }
  }
  return mejor ?? { puestas: [], largo: 0, sinLugar: [] }
}

export interface MoldeTalla {
  /** Talla (letra) o "a medida". */
  nombre: string
  svg: string
  piezas: Pieza[]
  corte: Corte[]
  /** Cuántas prendas de esta talla van en la tizada. */
  cantidad: number
}

export interface OpcionesTizada {
  /** Tela de la lista de corte ("tela principal", "forro"…). Sin ella, la que más piezas lleva. */
  material?: string
  /** Ancho útil de la tela en mm (sin orillos). */
  anchoMm: number
  /** Tela doblada a lo largo (orillo con orillo): las piezas al doblez van contra el doblez y cada pieza sale doble. */
  doblada: boolean
  /** Tela con pelo o estampado con sentido: las piezas no se giran. */
  unSentido: boolean
}

export interface PiezaTizada {
  pieza: string
  talla: string
  /** Va contra el doblez de la tela (x = 0). */
  pegada: boolean
  /** Trazos en mm, con la esquina en (x, y). */
  trazos: Pt[][]
  x: number
  y: number
  forma: Forma
}

export interface Tizada {
  material: string
  materiales: string[]
  celda: number
  /** Ancho de la tizada en mm (la mitad de la tela si va doblada). */
  anchoMm: number
  largoMm: number
  /** Fracción de la tela que ocupan las piezas. */
  aprovechamiento: number
  prendas: number
  piezas: PiezaTizada[]
  /** Piezas más anchas que la tela. */
  sinLugar: string[]
  doblada: boolean
}

/** Telas de la lista de corte, la que más piezas lleva primero. */
export function materialesDe(corte: Corte[]): string[] {
  const n = new Map<string, number>()
  for (const c of corte) for (const m of c.materiales) n.set(m.material, (n.get(m.material) ?? 0) + m.cantidad)
  return [...n].sort((a, b) => b[1] - a[1]).map(([m]) => m)
}

export function tizada(tallas: MoldeTalla[], o: OpcionesTizada, celda = CELDA): Tizada {
  const materiales = [...new Set(tallas.flatMap((t) => materialesDe(t.corte)))]
  const material = o.material && materiales.includes(o.material) ? o.material : materiales[0] ?? ''
  const ancho = Math.floor((o.doblada ? o.anchoMm / 2 : o.anchoMm) / celda)
  const items: Item<{ pieza: string; talla: string; pegada: boolean }>[] = []
  // Giros permitidos: 180° salvo tela con sentido; sin hilo marcado (ribetes, cinturones), también 90°.
  const formas = (t: Pt[][], girar: (t: Pt[][]) => Pt[][], libre: boolean) => {
    const giros = [t, ...(o.unSentido ? [] : [girar(t)]), ...(libre ? [girar90(t), ...(o.unSentido ? [] : [girar(girar90(t))])] : [])]
    return giros.map((g) => forma(g, celda))
  }
  for (const talla of tallas) {
    if (talla.cantidad < 1) continue
    const contornos = trazosDe(talla.svg, talla.piezas)
    for (const c of talla.corte) {
      const p = talla.piezas.find((x) => x.id === c.id) ?? talla.piezas.find((x) => x.nombre === c.pieza)
      if (!p) continue
      let trazos = contornos.get(p.id) ?? [{ puntos: [[0, 0], [p.ancho, 0], [p.ancho, p.alto], [0, p.alto], [0, 0]] as Pt[], margen: false }]
      // Hilo horizontal en el molde: se acuesta la pieza para que el hilo vaya a lo largo de la tela.
      if (c.grano !== undefined && Math.abs(Math.cos((c.grano * Math.PI) / 180)) > 0.7) trazos = trazos.map((t) => ({ ...t, puntos: girar90([t.puntos])[0] ?? [] }))
      const base = trazos.map((t) => t.puntos)
      const libre = c.grano === undefined
      for (const m of c.materiales) {
        if (m.material !== material) continue
        const lado = ladoDoblez(trazos)
        const vertical = lado === 'izq' || lado === 'der'
        const pegada = m.doblez && o.doblada && vertical && !m.sesgo
        const ref = { pieza: c.pieza, talla: talla.nombre, pegada }
        const copias: Omit<Item<typeof ref>, 'ref'>[] = []
        if (pegada) {
          // Contra el doblez de la tela: el doblez de la pieza a la izquierda; voltearla de arriba abajo la deja ahí.
          const t = lado === 'der' ? espejo(base) : base
          for (let i = 0; i < m.cantidad; i++) copias.push({ formas: formas(t, voltear, false), pegada: true })
        } else {
          let t = m.doblez ? desplegar(base, lado) : base
          if (m.sesgo) t = alSesgo(t)
          // Tela doblada: cada pieza sale doble (y en espejo), así que van la mitad.
          const n = o.doblada ? Math.ceil(m.cantidad / 2) : m.cantidad
          for (let i = 0; i < n; i++) copias.push({ formas: formas(m.espejo && !o.doblada && i % 2 === 1 ? espejo(t) : t, girar180, libre && !m.sesgo) })
        }
        for (let k = 0; k < talla.cantidad; k++) for (const x of copias) items.push({ ...x, ref })
      }
    }
  }
  const { puestas, largo, sinLugar } = tender(items, ancho)
  const area = puestas.reduce((s, p) => s + p.forma.area, 0)
  return {
    material,
    materiales,
    celda,
    anchoMm: ancho * celda,
    largoMm: largo * celda,
    aprovechamiento: largo ? area / (ancho * celda * largo * celda) : 0,
    prendas: tallas.reduce((s, t) => s + Math.max(0, t.cantidad), 0),
    piezas: puestas.map((p) => ({ ...p.ref, trazos: p.forma.trazos, x: p.x * celda, y: p.y * celda, forma: p.forma })),
    sinLugar: [...new Set(sinLugar.map((r) => r.pieza))],
    doblada: o.doblada,
  }
}

/** Metros de tela por prenda: el largo de la tizada entre las prendas, hacia arriba a 5 cm. */
export const metrosPorPrenda = (t: Tizada) => (t.prendas ? Math.ceil((t.largoMm / 1000 / t.prendas) * 20 - 1e-9) / 20 : 0)

/** SVG de la tizada a escala 1:1 (en mm), acostada: el largo de la tela va de izquierda a derecha. */
/** Contorno de una pieza puesta, como `d` de SVG (en mm de la tizada). */
export const dPieza = (p: Pick<PiezaTizada, 'trazos' | 'x' | 'y'>) =>
  p.trazos.map((s) => 'M' + s.map(([x, y]) => `${(x + p.x).toFixed(1)},${(y + p.y).toFixed(1)}`).join('L')).join('')

type Tramo = [number, number]
/** Cruces de un trazo con la horizontal y (corte semiabierto: no cuenta el punto de abajo de cada tramo). */
function cruces(s: Pt[], y: number, out: number[]) {
  for (let i = 1; i < s.length; i++) {
    const [ax, ay] = s[i - 1] ?? [0, 0]
    const [bx, by] = s[i] ?? [0, 0]
    if (ay !== by && y >= Math.min(ay, by) && y < Math.max(ay, by)) out.push(ax + ((y - ay) * (bx - ax)) / (by - ay))
  }
}

/** Lo que cubre la pieza en cada renglón de `paso` mm (en mm de la pieza). Cada trazo cubre de su primer a su último cruce
 *  (los abiertos, cerrados por su cuerda: así una pieza al doblez llega hasta el doblez), sin pasar de la primera y la última
 *  línea del contorno, y los tramos que se tocan se unen. Se guarda por pieza: se pide en cada arrastre. */
const renglones = new WeakMap<Pt[][], { y: number; tramos: Tramo[] }[]>()
function filasRelleno(trazos: Pt[][], paso: number) {
  const hecho = renglones.get(trazos)
  if (hecho) return hecho
  const ys = trazos.flat().map((q) => q[1])
  const out: { y: number; tramos: Tramo[] }[] = []
  const y0 = Math.min(...ys)
  const y1 = Math.max(...ys)
  for (let k = 0, n = Math.ceil((y1 - y0) / paso); ys.length && k <= n; k++) {
    const y = Math.min(y0 + k * paso, y1 - 0.01)
    const todos: number[] = []
    for (const s of trazos) cruces(s, y, todos)
    const min = Math.min(...todos)
    const max = Math.max(...todos)
    const tramos: Tramo[] = []
    for (const s of trazos) {
      const xs: number[] = []
      cruces(s.length > 2 ? [...s, s[0] ?? [0, 0]] : s, y, xs)
      if (xs.length) tramos.push([Math.max(min, Math.min(...xs)), Math.min(max, Math.max(...xs))])
    }
    tramos.sort((a, b) => a[0] - b[0])
    const unidos: Tramo[] = []
    for (const [a, b] of tramos) {
      const u = unidos.at(-1)
      if (u && a <= u[1] + 1) u[1] = Math.max(u[1], b)
      else unidos.push([a, b])
    }
    out.push({ y, tramos: unidos })
  }
  renglones.set(trazos, out)
  return out
}

/** El relleno de una pieza puesta, como `d` de SVG: sigue la silueta de cada forma de la pieza, sin la escalera de la cuadrícula. */
export function dRelleno(p: Pick<PiezaTizada, 'trazos' | 'x' | 'y'>, paso = 2): string {
  const out: string[] = []
  const punto = (x: number, y: number) => `${(x + p.x).toFixed(1)},${(y + p.y).toFixed(1)}`
  type Corrida = { izq: string[]; der: string[]; ult: Tramo }
  const cerrar = (c: Corrida) => out.push(`M${[...c.izq, ...c.der.reverse()].join('L')}Z`)
  let activas: Corrida[] = []
  let yAnt = 0
  for (const { y, tramos } of filasRelleno(p.trazos, paso)) {
    const siguen: Corrida[] = []
    const usadas = new Set<Corrida>()
    for (const t of tramos) {
      const toca = activas.filter((c) => t[0] <= c.ult[1] && t[1] >= c.ult[0])
      const sola = toca.length === 1 && tramos.filter((u) => toca[0] && u[0] <= toca[0].ult[1] && u[1] >= toca[0].ult[0]).length === 1
      if (sola && toca[0]) {
        const c = toca[0]
        c.izq.push(punto(t[0], y))
        c.der.push(punto(t[1], y))
        c.ult = t
        siguen.push(c)
        usadas.add(c)
      } else {
        // Se parte o se junta: otra figura que arranca en el renglón de antes, para que no quede una raya entre las dos.
        const desde = toca.length ? [punto(t[0], yAnt), punto(t[0], y)] : [punto(t[0], y)]
        siguen.push({ izq: desde, der: toca.length ? [punto(t[1], yAnt), punto(t[1], y)] : [punto(t[1], y)], ult: t })
      }
    }
    for (const c of activas) if (!usadas.has(c)) cerrar(c)
    activas = siguen
    yAnt = y
  }
  for (const c of activas) cerrar(c)
  return out.join('')
}

/** Dónde y de qué tamaño va el nombre de una pieza: a lo largo de la pieza (la tizada se ve acostada). */
export function rotulo(p: Pick<PiezaTizada, 'x' | 'y' | 'forma'>, celda: number, texto: string) {
  const w = p.forma.w * celda
  const h = p.forma.h * celda
  return { cx: p.x + w / 2, cy: p.y + h / 2, tam: Math.max(4, Math.min(28, w * 0.4, h / (texto.length * 0.6))) }
}

export function svgTizada(t: Tizada, textos: { doblez: string; orillo: string; titulo: string }, colores = { tela: '#efe6d2', pieza: '#fffdf7', linea: '#1e1b18' }): string {
  const L = Math.max(t.largoMm, 10)
  const A = t.anchoMm
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  // Primero todos los rellenos y luego los contornos: así ningún relleno tapa la línea de la pieza de al lado.
  const rellenos = t.piezas.map((p) => `<path d="${dRelleno(p)}" fill="${colores.pieza}"/>`)
  const piezas = t.piezas.map((p) => {
    const texto = `${p.pieza} (${p.talla})`
    const { cx, cy, tam } = rotulo(p, t.celda, texto)
    // El texto se escribe derecho en la tizada acostada: se gira 90° de vuelta en su sitio.
    return `<g><path d="${dPieza(p)}" fill="none" stroke="${colores.linea}" stroke-width="1"/>`
      + `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" transform="rotate(90 ${cx.toFixed(1)} ${cy.toFixed(1)})" font-size="${tam.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" fill="${colores.linea}">${esc(texto)}</text></g>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}mm" height="${A}mm" viewBox="0 0 ${L} ${A}">`
    + `<title>${esc(textos.titulo)}</title>`
    + `<rect width="${L}" height="${A}" fill="${colores.tela}"/>`
    + `<g transform="translate(0 ${A}) rotate(-90)">${rellenos.join('')}${piezas.join('')}</g>`
    + `<text x="8" y="${A - 8}" font-size="14" font-family="sans-serif" fill="${colores.linea}">${esc(t.doblada ? textos.doblez : textos.orillo)}</text>`
    + `<text x="8" y="20" font-size="14" font-family="sans-serif" fill="${colores.linea}">${esc(textos.orillo)}</text>`
    + `</svg>`
}
