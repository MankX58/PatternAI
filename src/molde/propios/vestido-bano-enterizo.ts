// Molde propio (ConfeccIA, MIT): vestido de baño enterizo clásico, como diseño de FreeSewing v4.
// FreeSewing no tiene uno (PLAN.md §7.3, 2f). Las opciones son las mismas del plano de la 2b
// (src/planos/vestido-bano.ts): escote, tirante, espalda y pierna.
//
// Se dibuja la mitad derecha de cada pieza (eje x = centro, al doblez), con la cintura en y = 0.
// Tela de punto elástica: el ancho y el largo se reducen con la elasticidad (holgura negativa).
// Delantero y espalda comparten el costado (axila, cintura, pierna) para que las costuras midan lo mismo.
import { Design } from '@freesewing/core'
import { OPCIONES, POR_DEFECTO } from '../../planos/vestido-bano.ts'

// Lo mínimo de la API de FreeSewing que se usa aquí (el paquete no trae tipos).
interface P {
  x: number
  y: number
  shift(angulo: number, distancia: number): P
  translate(x: number, y: number): P
  flipY(eje: P): P
  copy(): P
}
interface Pa {
  move(p: P): Pa
  line(p: P): Pa
  curve(cp1: P, cp2: P, p: P): Pa
  close(): Pa
  join(otro: Pa): Pa
  offset(d: number): Pa
  reverse(): Pa
  clone(): Pa
  split(p: P): Pa[]
  end(): P
  length(): number
  addClass(c: string): Pa
  setClass(c: string): Pa
  hide(): Pa
  unhide(): Pa
  ops: { type: string; cp1?: P; cp2?: P; to?: P }[]
}
/** Las medidas que pide el diseño (FreeSewing no dibuja si falta alguna). */
type Medidas = Record<'chest' | 'waist' | 'seat' | 'waistToArmpit' | 'waistToSeat' | 'hpsToWaistFront' | 'hpsToWaistBack' | 'crossSeam' | 'crossSeamFront' | 'shoulderToShoulder' | 'neck', number>

interface Dibujo {
  Point: new (x: number, y: number) => P
  Path: new () => Pa
  points: Record<string, P>
  paths: Record<string, Pa>
  options: Record<string, number | string>
  measurements: Medidas
  sa: number
  store: { get(k: string): unknown; set(k: string, v: unknown): void; cutlist: { setCut(c: object): void } }
  utils: { curveIntersectsY(a: P, b: P, c: P, d: P, y: number): P | P[] | false; stretchToScale(s: number): number }
  macro(nombre: string, config: object): void
  part: { hide(): unknown }
}

const SLUG = 'vestido-bano-enterizo'
const pick = <T>(r: Record<string, T>, k: number | string | undefined, d: string) => r[String(k)] ?? (r[d] as T)

function base({ Point, points, options, measurements: m, store, utils, part }: Dibujo) {
  const sx = utils.stretchToScale(Number(options.xStretch))
  const sy = utils.stretchToScale(Number(options.yStretch))
  const conTirantes = options.tirante !== 'halter'

  // Alturas comunes (cintura = 0): axila, cadera y la pierna en el costado.
  const yAxila = -m.waistToArmpit * sy
  const xBusto = (m.chest / 4) * sx
  const xCintura = (m.waist / 4) * sx
  const xCadera = (m.seat / 4) * sx
  const yCadera = m.waistToSeat * sy
  const yEntrepiernaF = m.crossSeamFront * sy
  const yEntrepiernaE = (m.crossSeam - m.crossSeamFront) * sy
  const medioEntrepierna = (m.seat * Number(options.crotchWidth)) / 2
  const yPierna = yEntrepiernaF * pick({ alta: 0.12, clasica: 0.42, short: 0.78 }, options.pierna, 'clasica')
  const xPierna = yPierna <= yCadera ? xCintura + (xCadera - xCintura) * (yPierna / yCadera) : xCadera

  // Tirante: a media altura del hombro, centrado a un 27 % del ancho de hombros (el halter va más adentro).
  const anchoTirante = pick({ delgado: 12, ancho: 30, halter: 25 }, options.tirante, 'delgado')
  const xTirante = m.shoulderToShoulder * (conTirantes ? 0.27 : 0.17)

  // La sisa baja de la axila lo mismo adelante y atrás (el costado tiene que medir igual).
  const yAxilaSisa = yAxila + 0.12 * (yAxila + m.hpsToWaistFront * sy)

  for (const [v, hps] of [['f', m.hpsToWaistFront], ['e', m.hpsToWaistBack]] as const) {
    const yHps = -hps * sy
    const d = yAxila - yHps // de la base del cuello a la axila
    const yTirante = yHps + 0.35 * d
    store.set(`${v}.subida`, yTirante - yHps) // lo que sube el tirante desde la pieza hasta el hombro
    const tIn = new Point(xTirante - anchoTirante / 2, yTirante)
    const tOut = new Point(xTirante + anchoTirante / 2, yTirante)
    const axila = new Point(xBusto, yAxilaSisa)
    const pierna = new Point(xPierna, yPierna)
    const yEntrepierna = v === 'f' ? yEntrepiernaF : yEntrepiernaE
    const entrepierna = new Point(medioEntrepierna, yEntrepierna)

    // Pierna: el delantero se escota más; la espalda cubre más (curva más baja y abierta).
    const alto = yEntrepierna - yPierna
    const ancho = xPierna - medioEntrepierna
    const [a, b, c, e] = v === 'f' ? [0.5, 0.15, 0.1, 0.6] : [0.15, 0.45, 0.35, 0.35]

    // Borde de arriba en el centro: escote (delantero) o espalda.
    const yCentro = v === 'f'
      ? pick({ recto: yTirante + 0.2 * d, redondo: yTirante + 0.45 * d, corazon: yTirante + 0.55 * d, v: yAxila + 0.15 * d }, options.escote, 'redondo')
      : pick({ alta: yTirante + 0.35 * d, u: yAxila * 0.65, baja: yAxila * 0.25 }, options.espalda, 'u')
    const centro = new Point(0, yCentro)
    // Sin tirantes atrás (halter): la espalda va del centro a la axila.
    const halterEspalda = v === 'e' && !conTirantes
    const hasta = halterEspalda ? axila : tIn

    const nuevos: Record<string, P> = {
      TiranteIn: tIn,
      TiranteOut: tOut,
      Axila: axila,
      Cintura: new Point(xCintura, 0),
      Cadera: new Point(xCadera, yCadera),
      Pierna: pierna,
      Entrepierna: entrepierna,
      CentroAbajo: new Point(0, yEntrepierna),
      PiernaCp: pierna.translate(-ancho * a, alto * b),
      EntrepiernaCp: entrepierna.translate(ancho * c, -alto * e),
      // Sisa: del tirante a la axila.
      SisaCp1: tOut.translate(0, (axila.y - tOut.y) * 0.55),
      SisaCp2: axila.translate(-(axila.x - tOut.x) * 0.6, 0),
      CentroArriba: centro,
      BordeCp1: new Point(hasta.x * 0.6, centro.y),
      BordeCp2: hasta.translate(halterEspalda ? -hasta.x * 0.2 : 0, (centro.y - hasta.y) * 0.45),
    }
    if (v === 'f' && options.escote === 'corazon') {
      // Corazón: del tirante pasa por encima del busto y cae en V al centro.
      nuevos.PicoCp2 = tIn.translate(-tIn.x * 0.45, -0.02 * d)
      nuevos.PicoCp1 = new Point(tIn.x * 0.1, centro.y - 0.3 * d)
    }
    for (const [k, punto] of Object.entries(nuevos)) points[v + k] = punto
  }
  store.set('anchoTirante', anchoTirante)
  return part
}

/** Contorno de media pieza, del centro abajo al centro arriba (el centro es el doblez). */
function contorno(v: 'f' | 'e', { Path, points, options }: Dibujo): Pa {
  const halterEspalda = v === 'e' && options.tirante === 'halter'
  const pa = new Path()
    .move(points[`${v}CentroAbajo`] as P)
    .line(points[`${v}Entrepierna`] as P)
    .curve(points[`${v}EntrepiernaCp`] as P, points[`${v}PiernaCp`] as P, points[`${v}Pierna`] as P)
  const pierna = points[`${v}Pierna`] as P
  if (pierna.y > (points[`${v}Cadera`] as P).y) pa.line(points[`${v}Cadera`] as P)
  if (pierna.y > 0) pa.line(points[`${v}Cintura`] as P)
  pa.line(points[`${v}Axila`] as P)
  if (halterEspalda) return pa.curve(points.eBordeCp2 as P, points.eBordeCp1 as P, points.eCentroArriba as P)
  pa.curve(points[`${v}SisaCp2`] as P, points[`${v}SisaCp1`] as P, points[`${v}TiranteOut`] as P).line(points[`${v}TiranteIn`] as P)
  if (v === 'f' && options.escote === 'corazon')
    return pa.curve(points.fPicoCp2 as P, points.fPicoCp1 as P, points.fCentroArriba as P)
  if (v === 'f' && (options.escote === 'v' || options.escote === 'recto')) return pa.line(points.fCentroArriba as P)
  return pa.curve(points[`${v}BordeCp2`] as P, points[`${v}BordeCp1`] as P, points[`${v}CentroArriba`] as P)
}

function alDoblez(v: 'f' | 'e', d: Dibujo, nr: number, titulo: string) {
  const { Path, Point, points, paths, sa, macro } = d
  const borde = contorno(v, d).hide()
  const abajo = points[`${v}CentroAbajo`] as P
  const arriba = points[`${v}CentroArriba`] as P
  paths.seam = borde.clone().close().unhide().setClass('fabric')
  if (sa) paths.sa = new Path().move(abajo).join(borde.offset(sa)).line(arriba).setClass('fabric sa')
  macro('cutonfold', { from: arriba, to: abajo, grainline: true })
  macro('title', { at: new Point((points[`${v}Pierna`] as P).x * 0.45, 0), nr, title: titulo, brand: 'ConfeccIA' })
  paths.cintura = new Path().move(new Point(0, 0)).line(points[`${v}Cintura`] as P).setClass('help')
}

const opcionesBase = {
  escote: { list: [...OPCIONES.escote], dflt: POR_DEFECTO.escote, menu: 'style' },
  tirante: { list: [...OPCIONES.tirante], dflt: POR_DEFECTO.tirante, menu: 'style' },
  espalda: { list: [...OPCIONES.espalda], dflt: POR_DEFECTO.espalda, menu: 'style' },
  pierna: { list: [...OPCIONES.pierna], dflt: POR_DEFECTO.pierna, menu: 'style' },
  // Licra de baño: estira más a lo ancho que a lo largo.
  xStretch: { pct: 18, min: 5, max: 35, menu: 'fit' },
  yStretch: { pct: 8, min: 0, max: 20, menu: 'fit' },
  crotchWidth: { pct: 7, min: 5, max: 10, menu: 'fit' },
  // Largo de los tirantes: se ajusta en la prueba (no aplica al halter, que se amarra).
  strapLength: { pct: 100, min: 80, max: 130, menu: (_: object, o: Record<string, unknown>) => (o.tirante === 'halter' ? false : 'fit') },
}

const parteBase = {
  name: `${SLUG}.base`,
  measurements: ['chest', 'waist', 'seat', 'waistToArmpit', 'waistToSeat', 'hpsToWaistFront', 'hpsToWaistBack', 'crossSeam', 'crossSeamFront', 'shoulderToShoulder', 'neck'],
  options: opcionesBase,
  draft: base,
  hide: { self: true },
}

const front = {
  name: `${SLUG}.front`,
  from: parteBase,
  draft: (d: Dibujo) => {
    alDoblez('f', d, 1, 'front')
    d.store.cutlist.setCut([{ cut: 1, from: 'fabric', onFold: true }, { cut: 1, from: 'lining', onFold: true }])
    return d.part
  },
}

const back = {
  name: `${SLUG}.back`,
  from: parteBase,
  draft: (d: Dibujo) => {
    alDoblez('e', d, 2, 'back')
    d.store.cutlist.setCut({ cut: 1, from: 'fabric', onFold: true })
    return d.part
  },
}

/** Forro de entrepierna: el fondo del delantero y de la espalda, unidos por la costura de la entrepierna. */
const gusset = {
  name: `${SLUG}.gusset`,
  from: parteBase,
  draft: (d: Dibujo) => {
    const { Path, Point, points, paths, sa, utils, macro, store } = d
      const tramo = (v: 'f' | 'e', largo: number) => {
      const curva = new Path().move(points[`${v}Pierna`] as P).curve(points[`${v}PiernaCp`] as P, points[`${v}EntrepiernaCp`] as P, points[`${v}Entrepierna`] as P)
      const yCorte = (points[`${v}Entrepierna`] as P).y - Math.min(largo, 0.75 * ((points[`${v}Entrepierna`] as P).y - (points[`${v}Pierna`] as P).y))
      const r = utils.curveIntersectsY(points[`${v}Pierna`] as P, points[`${v}PiernaCp`] as P, points[`${v}EntrepiernaCp`] as P, points[`${v}Entrepierna`] as P, yCorte)
      const corte = Array.isArray(r) ? r[0] : r
      return corte ? (curva.split(corte)[1] as Pa) : curva
    }
    const fr = tramo('f', 90)
    // La espalda se refleja sobre la entrepierna y se pone debajo del delantero.
    const eje = points.eEntrepierna as P
    const mover = (p: P) => p.flipY(eje).translate(0, (points.fEntrepierna as P).y - eje.y)
    const op = tramo('e', 45).ops
    const atras = new Path().move(mover(op[0]?.to as P)).curve(mover(op[1]?.cp1 as P), mover(op[1]?.cp2 as P), mover(op[1]?.to as P)).reverse()
    const arriba = new Point(0, fr.ops[0]?.to?.y ?? 0)
    const abajo = new Point(0, atras.end().y)
    const borde = new Path().move(abajo).line(atras.end()).join(atras.reverse()).join(fr.reverse()).line(arriba)
    paths.seam = borde.clone().close().setClass('lining')
    if (sa) paths.sa = new Path().move(abajo).join(borde.offset(sa)).line(arriba).setClass('lining sa')
    paths.costura = new Path().move(new Point(0, (points.fEntrepierna as P).y)).line(points.fEntrepierna as P).setClass('help')
    macro('cutonfold', { from: arriba, to: abajo, grainline: true })
    macro('title', { at: new Point((fr.ops[0]?.to?.x ?? 0) * 0.55, (points.fEntrepierna as P).y - 25), nr: 3, title: 'gusset', scale: 0.5, brand: 'ConfeccIA' })
    store.cutlist.setCut({ cut: 1, from: 'lining', onFold: true })
    return d.part
  },
}

/** Tirantes (dos) o tiras del halter, dobladas por la mitad a lo largo. */
const strap = {
  name: `${SLUG}.strap`,
  from: parteBase,
  draft: (d: Dibujo) => {
    const { Path, Point, paths, sa, macro, store, options, measurements: m } = d
    const ancho = Number(store.get('anchoTirante'))
    const subidas = Number(store.get('f.subida'))
    const largo = options.tirante === 'halter' ? subidas + m.neck * 0.35 + 250 : (subidas + Number(store.get('e.subida'))) * Number(options.strapLength)
    const [a, b, c, e] = [new Point(0, 0), new Point(ancho * 2, 0), new Point(ancho * 2, largo), new Point(0, largo)]
    paths.seam = new Path().move(a).line(b).line(c).line(e).close().setClass('fabric')
    // El contorno va en sentido horario: el offset positivo de FreeSewing caería adentro.
    if (sa) paths.sa = paths.seam.offset(-sa).setClass('fabric sa')
    paths.doblez = new Path().move(new Point(ancho, 0)).line(new Point(ancho, largo)).setClass('help')
    macro('grainline', { from: new Point(ancho * 0.5, largo * 0.15), to: new Point(ancho * 0.5, largo * 0.85) })
    macro('title', { at: new Point(ancho * 1.5, largo * 0.3), nr: 4, title: options.tirante === 'halter' ? 'halterStrap' : 'strap', rotation: 90, scale: 0.5, brand: 'ConfeccIA' })
    store.cutlist.setCut({ cut: 2, from: 'fabric', identical: true })
    return d.part
  },
}

export const about = {
  id: SLUG,
  name: 'Vestido de baño enterizo clásico',
  design: 'ConfeccIA',
  code: 'ConfeccIA',
  description: 'Vestido de baño de una pieza, con tirantes o halter, en tela de punto elástica.',
  difficulty: 3,
  tags: ['swimwear'],
  techniques: ['elastic'],
  version: '1.0.0',
}

export default new Design({ data: about, parts: [front, back, gusset, strap] }) as unknown
