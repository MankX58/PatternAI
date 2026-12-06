// Creador de faldas y vestidos (4d): la geometría en números (sin FreeSewing), para poder probar en Node que las
// costuras que se unen miden lo mismo. falda-creador.ts y vestido-creador.ts la pasan a FreeSewing v4.
//
// Medias piezas: x = 0 es el centro (doblez o costura del centro), y crece hacia abajo. Cuerpo: la cintura en
// y = 0 y el resto hacia arriba (y negativa). Falda: arriba en y = 0 y el ruedo abajo.

export type Pt = { x: number; y: number }
/** Recta (sin puntos de control) o curva cúbica. */
export type Tramo = { a: Pt; b: Pt; c1?: Pt; c2?: Pt }

export const pt = (x: number, y: number): Pt => ({ x, y })
const linea = (a: Pt, b: Pt): Tramo => ({ a, b })
const curva = (a: Pt, c1: Pt, c2: Pt, b: Pt): Tramo => ({ a, c1, c2, b })
const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y)

export function enCurva(t: Tramo, u: number): Pt {
  if (!t.c1 || !t.c2) return pt(t.a.x + (t.b.x - t.a.x) * u, t.a.y + (t.b.y - t.a.y) * u)
  const v = 1 - u
  const [a, b, c, d] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]
  return pt(a * t.a.x + b * t.c1.x + c * t.c2.x + d * t.b.x, a * t.a.y + b * t.c1.y + c * t.c2.y + d * t.b.y)
}

export function largo(ts: Tramo[]): number {
  let s = 0
  for (const t of ts) {
    if (!t.c1) {
      s += dist(t.a, t.b)
      continue
    }
    let antes = t.a
    for (let i = 1; i <= 64; i++) {
      const p = enCurva(t, i / 64)
      s += dist(antes, p)
      antes = p
    }
  }
  return s
}

/** Arco de centro `o` y radio `r` como cúbicas de hasta 45°. El ángulo se mide desde abajo (+y) hacia +x. */
export function arco(o: Pt, r: number, desde: number, hasta: number): Tramo[] {
  const n = Math.max(1, Math.ceil(Math.abs(hasta - desde) / (Math.PI / 4) - 1e-9))
  const d = (hasta - desde) / n
  const k = (4 / 3) * Math.tan(d / 4) * r
  const p = (f: number) => pt(o.x + r * Math.sin(f), o.y + r * Math.cos(f))
  return Array.from({ length: n }, (_, i) => {
    const [f0, f1] = [desde + i * d, desde + (i + 1) * d]
    const [a, b] = [p(f0), p(f1)]
    return curva(a, pt(a.x + k * Math.cos(f0), a.y - k * Math.sin(f0)), pt(b.x - k * Math.cos(f1), b.y + k * Math.sin(f1)), b)
  })
}

/* ------------------------------------------------------------------ Falda */

/** Fondo de cada prense (lo que entra por lado): 3,5 cm. */
export const PLIEGUE = 35
export const CIRCULARES = ['semicircular', 'circular']

export interface EntradaFalda {
  /** Cuarto del contorno de arriba (cintura o bajo busto) con holgura: lo que mide la costura de arriba sin pinzas. */
  T: number
  /** Cuarto de la cadera con holgura. */
  qH: number
  /** De arriba a la línea de cadera. */
  hd: number
  /** Largo desde arriba hasta el ruedo. */
  L: number
  estilo: string
  espalda: boolean
  /** Pinza máxima por media pieza (0 en corte imperio: la falda no toca la cintura). */
  pinzaMax: number
  /** Cuánto baja el centro de la espalda en la cintura (la falda sola: 1 cm). */
  bajaCentro: number
}

export interface MitadFalda {
  arriba: Tramo[]
  costado: Tramo[]
  ruedo: Tramo[]
  /** Centro, de abajo a arriba (doblez o costura). */
  centro: [Pt, Pt]
  pinza?: { izq: Pt; der: Pt; punta: Pt }
  /** Líneas de doblez de los prenses. */
  prenses: [Pt, Pt][]
  /** Corte para el godet, desde el ruedo hacia arriba. */
  abertura?: [Pt, Pt]
  /** Lo que se recoge arriba (pinza o prenses): arriba mide T + recogido. */
  recogido: number
  /** Punto de la cadera en el costado (piquete). */
  cadera: Pt
  /** Faldas circulares: radio de arriba y ángulo de la media pieza. */
  circulo?: { radio: number; angulo: number }
}

export function mitadFalda(e: EntradaFalda): MitadFalda {
  const L = e.L
  const hd = Math.min(e.hd, L - 50)
  if (CIRCULARES.includes(e.estilo)) {
    // Semicircular: la falda entera es media circunferencia; circular: una entera. La media pieza es un cuarto de eso.
    const giro = e.estilo === 'circular' ? 2 * Math.PI : Math.PI
    const r = (4 * e.T) / giro
    const a = giro / 4
    const o = pt(0, -r)
    const p = (rr: number) => pt(rr * Math.sin(a), -r + rr * Math.cos(a))
    return {
      arriba: arco(o, r, 0, a),
      costado: [linea(p(r), p(r + L))],
      ruedo: arco(o, r + L, a, 0),
      centro: [pt(0, L), pt(0, 0)],
      prenses: [],
      recogido: 0,
      cadera: p(r + hd),
      circulo: { radio: r, angulo: a },
    }
  }
  const prenses = e.estilo === 'prenses'
  const S = e.qH - e.T
  const anchoCadera = prenses ? e.qH + 4 * PLIEGUE : e.qH
  const pinza = !prenses && S > 0 ? Math.min(S / 2, e.pinzaMax) : 0
  const entra = prenses ? 0 : S - pinza // lo que el costado entra de la cadera a la cintura
  const xT = anchoCadera - entra
  const yC = e.espalda ? e.bajaCentro : 0
  const yArriba = (x: number) => yC - (yC * x) / xT
  const cadera = pt(anchoCadera, hd)

  const vuelo = ({ lapiz: -25, a: 0.12 * (L - hd), evase: 0.28 * (L - hd) } as Record<string, number>)[e.estilo] ?? 0
  const xR = anchoCadera + vuelo
  // Con vuelo el costado sube en el ruedo para medir lo mismo que el centro (el ruedo queda parejo al ponérsela).
  const yR = vuelo > 0 ? hd + Math.sqrt((L - hd) ** 2 - vuelo ** 2) : L
  const ruedoCostado = pt(xR, yR)
  let ruedo: Tramo
  if (vuelo > 0) {
    const n = dist(cadera, ruedoCostado)
    const [dx, dy] = [(ruedoCostado.x - cadera.x) / n, (ruedoCostado.y - cadera.y) / n]
    ruedo = curva(ruedoCostado, pt(xR - dy * xR * 0.3, yR + dx * xR * 0.3), pt(xR * 0.35, L), pt(0, L))
  } else ruedo = linea(ruedoCostado, pt(0, L))

  const r: MitadFalda = {
    arriba: [linea(pt(0, yC), pt(xT, 0))],
    costado: [
      Math.abs(entra) > 1 ? curva(pt(xT, 0), pt(xT + entra * 0.1, hd * 0.35), pt(anchoCadera, hd * 0.62), cadera) : linea(pt(xT, 0), cadera),
      linea(cadera, ruedoCostado),
    ],
    ruedo: [ruedo],
    centro: [pt(0, L), pt(0, yC)],
    prenses: [],
    recogido: xT - e.T,
    cadera,
  }
  if (pinza > 0) {
    const x = anchoCadera * (e.espalda ? 0.5 : 0.42)
    r.pinza = { izq: pt(x - pinza / 2, yArriba(x - pinza / 2)), der: pt(x + pinza / 2, yArriba(x + pinza / 2)), punta: pt(x, Math.min(e.espalda ? 130 : 90, hd - 20)) }
  }
  if (prenses) {
    const p = r.recogido / 2
    for (const c of [xT / 3, (2 * xT) / 3])
      for (const x of [c - p / 2, c + p / 2]) r.prenses.push([pt(x, yArriba(x)), pt(x, hd * 0.5)])
  }
  if (e.estilo === 'godets') {
    const x = anchoCadera * 0.5
    r.abertura = [pt(x, L), pt(x, L - largoGodet(L, hd))]
  }
  return r
}

export const largoGodet = (L: number, hd: number) => Math.round(0.4 * (L - hd))

/** Godet: triángulo con el ruedo curvo, tan alto como su corte. */
export function godet(alto: number): Tramo[] {
  const w = alto * 0.7
  return [linea(pt(w / 2, 0), pt(w, alto)), curva(pt(w, alto), pt(w * 0.75, alto + w * 0.12), pt(w * 0.25, alto + w * 0.12), pt(0, alto)), linea(pt(0, alto), pt(w / 2, 0))]
}

/** Largo de la falda desde la cintura. */
export function largoFalda(largo: string, m: { waistToKnee: number; waistToFloor: number }): number {
  return ({
    mini: m.waistToKnee * 0.7,
    midi: m.waistToKnee + 0.5 * (m.waistToFloor - m.waistToKnee),
    tobillo: m.waistToFloor - 60,
  } as Record<string, number>)[largo] ?? m.waistToKnee
}

/* ------------------------------------------------------------------ Cuerpo del vestido */

export interface MedidasCuerpo {
  chest: number
  waist: number
  underbust: number
  neck: number
  shoulderToShoulder: number
  shoulderSlope: number
  hpsToWaistFront: number
  hpsToWaistBack: number
  hpsToBust: number
  bustSpan: number
  waistToArmpit: number
  waistToUnderbust: number
}

export interface MitadCuerpo {
  /** Del centro al costado, abajo (cintura o bajo busto). */
  abajo: Tramo[]
  /** Del costado abajo a la axila (el delantero, con la pinza del costado abierta). */
  costado: Tramo[]
  /** De la axila al hombro. */
  sisa: Tramo[]
  /** Del hombro al cuello. */
  hombro: Tramo
  /** Del cuello al centro. */
  escote: Tramo[]
  /** Centro, de arriba (escote) a abajo. */
  centro: [Pt, Pt]
  pinza: { izq: Pt; der: Pt; punta: Pt }
  /** Pinza de busto en el costado (delantero). */
  pinzaCostado?: { abajo: Pt; arriba: Pt; punta: Pt }
}

export interface Cuerpo {
  delantero: MitadCuerpo
  espalda: MitadCuerpo
  /** Cuarto del contorno de abajo con holgura: lo que mide la costura de abajo sin pinzas (y la de arriba de la falda). */
  qB: number
  /** Altura de abajo: 0 en la cintura; negativa en corte imperio. */
  yB: number
}

/**
 * Cuerpo base de tela plana: pinza de cintura adelante y atrás y pinza de busto en el costado.
 * ponytail: bloque simplificado (sin pinza de hombro en la espalda ni copa); si la prueba muestra bolsas, se ajusta
 * la holgura o se agrega la pinza de hombro.
 */
export function cuerpo(m: MedidasCuerpo, o: { holguraBusto: number; holguraCintura: number; escote: string; imperio: boolean }): Cuerpo {
  const qC = (m.chest * (1 + o.holguraBusto)) / 4
  const yAx = -(m.waistToArmpit - 25) // la sisa baja 2,5 cm de la axila
  const yB = o.imperio ? -m.waistToUnderbust : 0
  const qB = ((o.imperio ? m.underbust : m.waist) * (1 + o.holguraCintura)) / 4
  const entra = Math.max(0, (qC - qB) / 2)
  const xB = Math.max(qC - entra, qB) // costado abajo
  const pinza = xB - qB
  const xCostado = (y: number) => qC + ((xB - qC) * (y - yAx)) / (yB - yAx)

  const nw = m.neck * 0.17 + (({ cuadrado: 15, bote: 40 } as Record<string, number>)[o.escote] ?? 0)
  const shX = m.shoulderToShoulder / 2
  const caida = (shX - nw) * Math.tan((m.shoulderSlope * Math.PI) / 180)
  const anchoPinza = (x: number, y: number, punta: number) => ({ izq: pt(x - pinza / 2, y), der: pt(x + pinza / 2, y), punta: pt(x, punta) })

  // Espalda.
  const hpsE = pt(nw, -m.hpsToWaistBack)
  const hombroE = pt(shX, hpsE.y + caida)
  const fondoE = ({ cuadrado: 25, bote: 15 } as Record<string, number>)[o.escote] ?? 20
  const cuelloE = pt(0, hpsE.y + fondoE)
  const axilaE = pt(qC, yAx)
  const espalda: MitadCuerpo = {
    abajo: [linea(pt(0, yB), pt(xB, yB))],
    costado: [linea(pt(xB, yB), axilaE)],
    sisa: [curva(axilaE, pt(shX + (qC - shX) * 0.3, yAx), pt(shX - 3, hombroE.y + (yAx - hombroE.y) * 0.5), hombroE)],
    hombro: linea(hombroE, hpsE),
    escote: [curva(hpsE, pt(nw, hpsE.y + fondoE * 0.6), pt(nw * 0.5, cuelloE.y), cuelloE)],
    centro: [cuelloE, pt(0, yB)],
    pinza: anchoPinza(qB * 0.5 + pinza / 2, yB, yAx + 30),
  }

  // Delantero: mismo ancho de cuello y mismo hombro que la espalda; lo que el delantero tiene de más largo sobre el
  // busto va en la pinza del costado (así los costados miden igual al cerrar la pinza).
  const hpsF = pt(nw, -m.hpsToWaistFront)
  const hombroF = pt(shX, hpsF.y + caida)
  const k = Math.min(45, Math.max(0, m.hpsToWaistFront - m.hpsToWaistBack + (m.chest - m.underbust) * 0.15))
  const yBusto = hpsF.y + m.hpsToBust
  const yPinza = Math.min(Math.max(yBusto + 10, yAx + 25), yB - 25)
  const abajoPC = pt(xCostado(yPinza), yPinza)
  const arribaPC = pt(abajoPC.x, yPinza - k)
  const axilaF = pt(qC, yAx - k)
  const prof = hpsF.y + (axilaF.y - hpsF.y) * (({ v: 0.7, cuadrado: 0.45 } as Record<string, number>)[o.escote] ?? 0)
  let escote: Tramo[]
  let cuelloF: Pt
  if (o.escote === 'v') {
    cuelloF = pt(0, prof)
    escote = [linea(hpsF, cuelloF)]
  } else if (o.escote === 'cuadrado') {
    cuelloF = pt(0, prof)
    escote = [linea(hpsF, pt(nw, prof)), linea(pt(nw, prof), cuelloF)]
  } else {
    const fondo = o.escote === 'bote' ? 30 : m.neck * 0.2
    cuelloF = pt(0, hpsF.y + fondo)
    escote = [curva(hpsF, pt(nw, hpsF.y + fondo * 0.55), pt(nw * 0.55, cuelloF.y), cuelloF)]
  }
  const xBusto = m.bustSpan / 2
  const delantero: MitadCuerpo = {
    abajo: [linea(pt(0, yB), pt(xB, yB))],
    costado: k > 1 ? [linea(pt(xB, yB), abajoPC), linea(abajoPC, arribaPC), linea(arribaPC, axilaF)] : [linea(pt(xB, yB), axilaF)],
    sisa: [curva(axilaF, pt(shX + (qC - shX) * 0.15, axilaF.y), pt(shX - 8, hombroF.y + (axilaF.y - hombroF.y) * 0.55), hombroF)],
    hombro: linea(hombroF, hpsF),
    escote,
    centro: [cuelloF, pt(0, yB)],
    pinza: anchoPinza(xBusto, yB, Math.min(yBusto + 25, yB - 20)),
    ...(k > 1 && { pinzaCostado: { abajo: abajoPC, arriba: arribaPC, punta: pt(xBusto + 25, yBusto) } }),
  }
  return { delantero, espalda, qB, yB }
}

/** Contorno de una media pieza del cuerpo, del centro abajo y en el sentido del reloj (para el SVG). */
export const contornoCuerpo = (c: MitadCuerpo): Tramo[] => [...c.abajo, ...c.costado, ...c.sisa, c.hombro, ...c.escote, linea(c.centro[0], c.centro[1])]

export interface Manga {
  contorno: Tramo[]
  copa: Tramo[]
  /** Alto de la copa. */
  alto: number
  ancho: number
}

/**
 * Manga de copa simétrica: el ancho sale del bíceps y el alto de la copa se busca (bisección) para que la copa mida
 * la sisa del delantero más la de la espalda, con un 4 % de embebido.
 */
export function manga(sisa: number, m: { biceps: number; shoulderToWrist: number }, tipo: string): Manga {
  let B = m.biceps * 1.15
  const copaDe = (h: number): Tramo[] => [
    curva(pt(-B / 2, 0), pt(-B / 2 + B * 0.17, -h * 0.08), pt(-B * 0.2, -h), pt(0, -h)),
    curva(pt(0, -h), pt(B * 0.2, -h), pt(B / 2 - B * 0.17, -h * 0.08), pt(B / 2, 0)),
  ]
  const meta = sisa * 1.04
  // Si ni con la copa más alta alcanza, la manga se ensancha.
  while (largo(copaDe(B * 0.9)) < meta) B *= 1.05
  let [lo, hi] = [B * 0.05, B * 0.9]
  for (let i = 0; i < 40; i++) {
    const h = (lo + hi) / 2
    if (largo(copaDe(h)) < meta) lo = h
    else hi = h
  }
  const h = (lo + hi) / 2
  const copa = copaDe(h)
  const total = ({ corta: 0.28, tresCuartos: 0.75 } as Record<string, number>)[tipo] ?? 1.03
  const bajo = Math.max(40, m.shoulderToWrist * total - h)
  const ruedo = B * (({ corta: 0.94, tresCuartos: 0.78 } as Record<string, number>)[tipo] ?? 0.6)
  return {
    contorno: [...copa, linea(pt(B / 2, 0), pt(ruedo / 2, bajo)), linea(pt(ruedo / 2, bajo), pt(-ruedo / 2, bajo)), linea(pt(-ruedo / 2, bajo), pt(-B / 2, 0))],
    copa,
    alto: h,
    ancho: B,
  }
}

/** El punto del contorno a la altura `y` (el primero que la cruza), o el último si ninguno llega. */
export function puntoEnY(ts: Tramo[], y: number): Pt {
  for (const t of ts) {
    let antes = t.a
    for (let i = 1; i <= 200; i++) {
      const p = enCurva(t, i / 200)
      if ((antes.y - y) * (p.y - y) <= 0) return p.y === antes.y ? p : pt(antes.x + ((p.x - antes.x) * (y - antes.y)) / (p.y - antes.y), y)
      antes = p
    }
  }
  return ts.at(-1)?.b ?? pt(0, y)
}
