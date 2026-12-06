// Molde propio (ConfeccIA, MIT): creador de faldas (4d), como diseño de FreeSewing v4. Estilo, largo, remate de
// cintura, cierre y bolsillos son las mismas opciones del plano (src/planos/opciones-creador.ts). La geometría está
// en creador.ts (probada en Node: costados iguales, cintura que mide lo pedido).
import { Design } from '@freesewing/core'
import { arco, godet, largoFalda, largoGodet, mitadFalda, pt, puntoEnY, type MitadFalda, type Tramo } from './creador.ts'
import { camino, marca, pieza, piquete, punto, type Dibujo } from './fs.ts'
import { FALDA_POR_DEFECTO, OPCIONES_FALDA } from '../../planos/opciones-creador.ts'

const SLUG = 'falda-creador'
const ANCHO_PRETINA = 35
const VISTA = 60

const elastico = (d: Dibujo) => d.options.remate === 'elastico'
/** Con elástico la falda entra por la cadera: arriba mide lo mismo que la cadera y no lleva cierre. */
function falda(d: Dibujo, espalda: boolean): MitadFalda {
  const { measurements: m, options: o } = d
  const qH = (m.seat * (1 + Number(o.hipEase))) / 4
  return mitadFalda({
    T: elastico(d) ? qH : (m.waist * (1 + Number(o.waistEase))) / 4,
    qH,
    hd: m.waistToSeat,
    L: largoFalda(String(o.largo), m),
    estilo: String(o.estilo),
    espalda,
    pinzaMax: elastico(d) ? 0 : 30,
    bajaCentro: elastico(d) ? 0 : 10,
  })
}
const cremalleraAtras = (d: Dibujo) => !elastico(d) && d.options.cierre === 'atras'

function mitad(d: Dibujo, espalda: boolean, nr: number, titulo: string) {
  const { paths, macro, options, store } = d
  const f = falda(d, espalda)
  const alDoblez = !(espalda && cremalleraAtras(d))
  pieza(d, [...f.arriba, ...f.costado, ...f.ruedo], { alDoblez })
  if (!alDoblez) {
    macro('grainline', { from: punto(d, pt(f.cadera.x * 0.3, 60)), to: punto(d, pt(f.cadera.x * 0.3, f.centro[0].y - 60)) })
    paths.cremallera = marca(d, [f.centro[1], pt(0, f.centro[1].y + 200)]).addText(`${SLUG}:cremallera`, 'center')
  }
  if (f.pinza) paths.pinza = marca(d, [f.pinza.izq, f.pinza.punta, f.pinza.der])
  f.prenses.forEach((l, i) => (paths[`prense${i}`] = marca(d, l)))
  if (f.abertura) paths.abertura = marca(d, f.abertura)
  piquete(d, 'cadera', f.cadera)
  const lado = camino(d, f.costado)
  if (espalda && !elastico(d) && options.cierre === 'costado') piquete(d, 'cremallera', lado.shiftAlong(200))
  if (options.bolsillos === 'costura') [60, 210].forEach((x, i) => piquete(d, `bolsillo${i}`, lado.shiftAlong(x)))
  if (!espalda && options.bolsillos === 'parche') {
    const [x, y] = [f.cadera.x * 0.3, f.cadera.y * 0.55]
    paths.parche = marca(d, [pt(x, y), pt(x + 150, y), pt(x + 150, y + 160), pt(x, y + 160), pt(x, y)])
  }
  macro('title', { at: punto(d, pt(f.cadera.x * 0.45, f.cadera.y + 60)), nr, title: titulo, brand: 'ConfeccIA' })
  store.cutlist.setCut(alDoblez ? { cut: 1, from: 'fabric', onFold: true } : { cut: 2, from: 'fabric' })
  return d.part
}

const rectangulo = (w: number, h: number): Tramo[] => [
  { a: pt(0, 0), b: pt(w, 0) },
  { a: pt(w, 0), b: pt(w, h) },
  { a: pt(w, h), b: pt(0, h) },
  { a: pt(0, h), b: pt(0, 0) },
]

/** Pieza suelta (no va al doblez), con su hilo y su título. */
function suelta(d: Dibujo, tramos: Tramo[], nr: number, titulo: string, corte: object, clase = 'fabric') {
  pieza(d, tramos, { alDoblez: false, clase })
  const xs = tramos.flatMap((t) => [t.a.x, t.b.x])
  const ys = tramos.flatMap((t) => [t.a.y, t.b.y])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const horizontal = x1 - x0 > y1 - y0
  const c = pt((x0 + x1) / 2, (y0 + y1) / 2)
  d.macro('grainline', horizontal ? { from: punto(d, pt(x0 + 20, y0 + 12)), to: punto(d, pt(x1 - 20, y0 + 12)) } : { from: punto(d, pt(c.x, y0 + 15)), to: punto(d, pt(c.x, y1 - 15)) })
  d.macro('title', { at: punto(d, c), nr, title: titulo, scale: 0.5, brand: 'ConfeccIA' })
  d.store.cutlist.setCut(corte)
  return d.part
}

/** Vista: la franja de arriba de la falda (6 cm), con la pinza o los prenses cerrados. */
function vista(d: Dibujo, espalda: boolean, nr: number, titulo: string) {
  const f = falda(d, espalda)
  let borde: Tramo[]
  if (f.circulo) {
    // El arco de abajo es el de arriba con 6 cm más de radio.
    const { radio, angulo } = f.circulo
    const centro = pt(0, -radio)
    const en = (r: number) => pt(r * Math.sin(angulo), -radio + r * Math.cos(angulo))
    borde = [...arco(centro, radio, 0, angulo), { a: en(radio), b: en(radio + VISTA) }, ...arco(centro, radio + VISTA, angulo, 0)]
  } else {
    const arriba = f.arriba[0]
    const yC = arriba?.a.y ?? 0
    const cerrado = f.recogido
    const xT = (arriba?.b.x ?? 0) - cerrado
    const lado = puntoEnY(f.costado, VISTA)
    borde = [
      { a: pt(0, yC), b: pt(xT, 0) },
      { a: pt(xT, 0), b: pt(lado.x - cerrado, VISTA) },
      { a: pt(lado.x - cerrado, VISTA), b: pt(0, VISTA + yC) },
    ]
  }
  const alDoblez = !(espalda && cremalleraAtras(d))
  pieza(d, borde, { alDoblez })
  const fin = borde.at(-1)?.b ?? pt(0, 0)
  if (!alDoblez) d.macro('grainline', { from: punto(d, pt(30, fin.y * 0.5 + 10)), to: punto(d, pt(30, fin.y - 10)) })
  d.macro('title', { at: punto(d, pt((borde[0]?.b.x ?? 0) * 0.45, VISTA * 0.45)), nr, title: titulo, scale: 0.4, brand: 'ConfeccIA' })
  d.store.cutlist.setCut(alDoblez ? [{ cut: 1, from: 'fabric', onFold: true }, { cut: 1, from: 'interfacing', onFold: true }] : [{ cut: 2, from: 'fabric' }, { cut: 2, from: 'interfacing' }])
  return d.part
}

export const BOLSA: Tramo[] = [
  { a: pt(0, 0), b: pt(170, 0) },
  { a: pt(170, 0), b: pt(170, 140) },
  { a: pt(170, 140), c1: pt(170, 220), c2: pt(120, 240), b: pt(60, 235) },
  { a: pt(60, 235), c1: pt(20, 232), c2: pt(0, 210), b: pt(0, 170) },
  { a: pt(0, 170), b: pt(0, 0) },
]

const opciones = {
  estilo: { list: [...OPCIONES_FALDA.estilo], dflt: FALDA_POR_DEFECTO.estilo, menu: 'style' },
  largo: { list: [...OPCIONES_FALDA.largo], dflt: FALDA_POR_DEFECTO.largo, menu: 'style' },
  remate: { list: [...OPCIONES_FALDA.remate], dflt: FALDA_POR_DEFECTO.remate, menu: 'style' },
  cierre: { list: [...OPCIONES_FALDA.cierre], dflt: FALDA_POR_DEFECTO.cierre, menu: (_: object, o: Record<string, unknown>) => (o.remate === 'elastico' ? false : 'style') },
  bolsillos: { list: [...OPCIONES_FALDA.bolsillos], dflt: FALDA_POR_DEFECTO.bolsillos, menu: 'style' },
  waistEase: { pct: 2, min: 0, max: 8, menu: 'fit' },
  hipEase: { pct: 4, min: 0, max: 12, menu: 'fit' },
}

const base = {
  name: `${SLUG}.base`,
  measurements: ['waist', 'seat', 'waistToSeat', 'waistToKnee', 'waistToFloor'],
  options: opciones,
  draft: (d: Dibujo) => d.part,
  hide: { self: true },
}
const parte = (nombre: string, draft: (d: Dibujo) => unknown) => ({ name: `${SLUG}.${nombre}`, from: base, draft })

const front = parte('front', (d) => mitad(d, false, 1, 'front'))
const back = parte('back', (d) => mitad(d, true, 2, 'back'))
const waistband = parte('waistband', (d) => {
  if (d.options.remate !== 'pretina') return d.part.hide()
  const T = (d.measurements.waist * (1 + Number(d.options.waistEase))) / 4
  const [w, h] = [4 * T + 30, 2 * ANCHO_PRETINA]
  d.paths.doblez = marca(d, [pt(0, h / 2), pt(w, h / 2)])
  return suelta(d, rectangulo(w, h), 3, 'waistband', [{ cut: 1, from: 'fabric' }, { cut: 1, from: 'interfacing' }])
})
const casing = parte('casing', (d) => {
  if (!elastico(d)) return d.part.hide()
  const [w, h] = [d.measurements.seat * (1 + Number(d.options.hipEase)) + 20, 80]
  d.paths.doblez = marca(d, [pt(0, h / 2), pt(w, h / 2)])
  return suelta(d, rectangulo(w, h), 3, 'casing', { cut: 1, from: 'fabric' })
})
const facingFront = parte('facingFront', (d) => (d.options.remate === 'vista' ? vista(d, false, 3, 'facingFront') : d.part.hide()))
const facingBack = parte('facingBack', (d) => (d.options.remate === 'vista' ? vista(d, true, 4, 'facingBack') : d.part.hide()))
const pocketBag = parte('pocketBag', (d) => (d.options.bolsillos === 'costura' ? suelta(d, BOLSA, 5, 'pocketBag', { cut: 4, from: 'lining' }, 'lining') : d.part.hide()))
const patchPocket = parte('patchPocket', (d) =>
  d.options.bolsillos === 'parche'
    ? suelta(d, [{ a: pt(0, 0), b: pt(150, 0) }, { a: pt(150, 0), b: pt(150, 135) }, { a: pt(150, 135), c1: pt(150, 155), c2: pt(140, 160), b: pt(125, 160) }, { a: pt(125, 160), b: pt(25, 160) }, { a: pt(25, 160), c1: pt(10, 160), c2: pt(0, 155), b: pt(0, 135) }, { a: pt(0, 135), b: pt(0, 0) }], 6, 'patchPocket', { cut: 2, from: 'fabric' })
    : d.part.hide(),
)
const godetPart = parte('godet', (d) => {
  if (d.options.estilo !== 'godets') return d.part.hide()
  const m = d.measurements
  return suelta(d, godet(largoGodet(largoFalda(String(d.options.largo), m), m.waistToSeat)), 7, 'godet', { cut: 4, from: 'fabric' })
})

export const about = {
  id: SLUG,
  name: 'Falda a tu medida (creador)',
  design: 'ConfeccIA',
  code: 'ConfeccIA',
  description: 'Falda recta, lápiz, en A, evasé, semicircular, circular, con prenses o con godets; largo, remate de cintura, cierre y bolsillos a elegir.',
  difficulty: 2,
  tags: ['skirt'],
  techniques: ['darts', 'zipper'],
  version: '1.0.0',
}

export default new Design({ data: about, parts: [front, back, waistband, casing, facingFront, facingBack, pocketBag, patchPocket, godetPart] }) as unknown
