// Molde propio (ConfeccIA, MIT): creador de vestidos (4d), como diseño de FreeSewing v4. Cuerpo base propio con
// pinzas (escote y manga a elegir) y la falda del creador unida en la cintura o en corte imperio. Las opciones son
// las del plano (src/planos/opciones-creador.ts); la geometría, la de creador.ts (probada en Node).
//
// Se escribió un cuerpo propio en vez de heredar el de Bella (FreeSewing v4 sí permite heredar piezas de otro
// diseño con `from`, como Bee con Bella): el escote de Bella solo cambia con sus opciones, y el creador necesita
// escote en V, cuadrado y bote, y que la cintura del cuerpo mida lo mismo que la de la falda.
import { Design } from '@freesewing/core'
import { contornoCuerpo, cuerpo, largo, largoFalda, manga, mitadFalda, pt, type Cuerpo, type MedidasCuerpo, type MitadFalda } from './creador.ts'
import { camino, marca, pieza, piquete, punto, type Dibujo } from './fs.ts'
import { BOLSA } from './falda-creador.ts'
import { OPCIONES_VESTIDO, VESTIDO_POR_DEFECTO } from '../../planos/opciones-creador.ts'

const SLUG = 'vestido-creador'
const imperio = (d: Dibujo) => d.options.union === 'imperio'
const atras = (d: Dibujo) => d.options.cierre === 'atras'

const elCuerpo = (d: Dibujo): Cuerpo =>
  cuerpo(d.measurements as MedidasCuerpo, { holguraBusto: Number(d.options.chestEase), holguraCintura: Number(d.options.waistEase), escote: String(d.options.escote), imperio: imperio(d) })

function laFalda(d: Dibujo, espalda: boolean): MitadFalda {
  const { measurements: m, options: o } = d
  const bajo = imperio(d) ? m.waistToUnderbust : 0
  return mitadFalda({
    T: elCuerpo(d).qB,
    qH: (m.seat * (1 + Number(o.hipEase))) / 4,
    hd: bajo + m.waistToSeat,
    L: bajo + largoFalda(String(o.largo), m),
    estilo: String(o.estilo),
    espalda,
    pinzaMax: imperio(d) ? 0 : 30,
    bajaCentro: 0,
  })
}

function mitadCuerpo(d: Dibujo, espalda: boolean, nr: number, titulo: string) {
  const { paths, macro, store } = d
  const c = elCuerpo(d)
  const v = espalda ? c.espalda : c.delantero
  const alDoblez = !(espalda && atras(d))
  const borde = contornoCuerpo(v).slice(0, -1) // sin el centro: del centro abajo al centro del escote
  pieza(d, borde, { alDoblez })
  if (!alDoblez) {
    macro('grainline', { from: punto(d, pt(v.pinza.punta.x * 0.4, v.centro[0].y + 40)), to: punto(d, pt(v.pinza.punta.x * 0.4, c.yB - 30)) })
    paths.cremallera = marca(d, [v.centro[0], v.centro[1]]).addText(`${SLUG}:cremallera`, 'center')
  }
  paths.pinza = marca(d, [v.pinza.izq, v.pinza.punta, v.pinza.der])
  if (v.pinzaCostado) paths.pinzaCostado = marca(d, [v.pinzaCostado.abajo, v.pinzaCostado.punta, v.pinzaCostado.arriba])
  const xs = borde.flatMap((t) => [t.a.x, t.b.x])
  macro('title', { at: punto(d, pt(Math.max(...xs) * 0.55, (c.yB + v.centro[0].y) / 2 + 30)), nr, title: titulo, scale: 0.6, brand: 'ConfeccIA' })
  if (!espalda && d.options.cierre === 'costado') piquete(d, 'cremallera', v.costado[0]?.a ?? pt(0, 0))
  store.cutlist.setCut(alDoblez ? { cut: 1, from: 'fabric', onFold: true } : { cut: 2, from: 'fabric' })
  return d.part
}

function piezaFalda(d: Dibujo, espalda: boolean, nr: number, titulo: string) {
  const { paths, macro, store, options } = d
  const f = laFalda(d, espalda)
  const alDoblez = !(espalda && atras(d))
  pieza(d, [...f.arriba, ...f.costado, ...f.ruedo], { alDoblez })
  if (!alDoblez) {
    macro('grainline', { from: punto(d, pt(f.cadera.x * 0.3, 60)), to: punto(d, pt(f.cadera.x * 0.3, f.centro[0].y - 60)) })
    paths.cremallera = marca(d, [f.centro[1], pt(0, f.centro[1].y + 150)]).addText(`${SLUG}:cremallera`, 'center')
  }
  if (f.pinza) paths.pinza = marca(d, [f.pinza.izq, f.pinza.punta, f.pinza.der])
  f.prenses.forEach((l, i) => (paths[`prense${i}`] = marca(d, l)))
  piquete(d, 'cadera', f.cadera)
  if (options.bolsillos === 'costura') {
    const lado = camino(d, f.costado)
    const desde = imperio(d) ? d.measurements.waistToUnderbust : 0
    ;[desde + 60, desde + 210].forEach((x, i) => piquete(d, `bolsillo${i}`, lado.shiftAlong(x)))
  }
  macro('title', { at: punto(d, pt(f.cadera.x * 0.45, f.cadera.y + 60)), nr, title: titulo, brand: 'ConfeccIA' })
  store.cutlist.setCut(alDoblez ? { cut: 1, from: 'fabric', onFold: true } : { cut: 2, from: 'fabric' })
  return d.part
}

const sisaTotal = (c: Cuerpo) => largo(c.delantero.sisa) + largo(c.espalda.sisa)

const opciones = {
  escote: { list: [...OPCIONES_VESTIDO.escote], dflt: VESTIDO_POR_DEFECTO.escote, menu: 'style' },
  manga: { list: [...OPCIONES_VESTIDO.manga], dflt: VESTIDO_POR_DEFECTO.manga, menu: 'style' },
  union: { list: [...OPCIONES_VESTIDO.union], dflt: VESTIDO_POR_DEFECTO.union, menu: 'style' },
  estilo: { list: [...OPCIONES_VESTIDO.estilo], dflt: VESTIDO_POR_DEFECTO.estilo, menu: 'style' },
  largo: { list: [...OPCIONES_VESTIDO.largo], dflt: VESTIDO_POR_DEFECTO.largo, menu: 'style' },
  cierre: { list: [...OPCIONES_VESTIDO.cierre], dflt: VESTIDO_POR_DEFECTO.cierre, menu: 'style' },
  bolsillos: { list: [...OPCIONES_VESTIDO.bolsillos], dflt: VESTIDO_POR_DEFECTO.bolsillos, menu: 'style' },
  chestEase: { pct: 8, min: 4, max: 16, menu: 'fit' },
  waistEase: { pct: 3, min: 0, max: 10, menu: 'fit' },
  hipEase: { pct: 4, min: 0, max: 12, menu: 'fit' },
}

const base = {
  name: `${SLUG}.base`,
  measurements: ['chest', 'waist', 'underbust', 'neck', 'shoulderToShoulder', 'shoulderSlope', 'hpsToWaistFront', 'hpsToWaistBack', 'hpsToBust', 'bustSpan', 'waistToArmpit', 'waistToUnderbust', 'biceps', 'shoulderToWrist', 'seat', 'waistToSeat', 'waistToKnee', 'waistToFloor'],
  options: opciones,
  draft: (d: Dibujo) => d.part,
  hide: { self: true },
}
const parte = (nombre: string, draft: (d: Dibujo) => unknown) => ({ name: `${SLUG}.${nombre}`, from: base, draft })

const bodiceFront = parte('bodiceFront', (d) => mitadCuerpo(d, false, 1, 'bodiceFront'))
const bodiceBack = parte('bodiceBack', (d) => mitadCuerpo(d, true, 2, 'bodiceBack'))
const skirtFront = parte('skirtFront', (d) => piezaFalda(d, false, 3, 'skirtFront'))
const skirtBack = parte('skirtBack', (d) => piezaFalda(d, true, 4, 'skirtBack'))

const sleeve = parte('sleeve', (d) => {
  if (d.options.manga === 'sisa') return d.part.hide()
  const mg = manga(sisaTotal(elCuerpo(d)), d.measurements, String(d.options.manga))
  pieza(d, mg.contorno, { alDoblez: false })
  const bajo = mg.contorno.at(-1)?.a.y ?? 0
  d.macro('grainline', { from: punto(d, pt(0, -mg.alto * 0.6)), to: punto(d, pt(0, bajo - 20)) })
  piquete(d, 'hombro', pt(0, -mg.alto))
  d.macro('title', { at: punto(d, pt(-mg.ancho * 0.25, Math.min(bajo * 0.5, -mg.alto * 0.2))), nr: 5, title: 'sleeve', scale: 0.5, brand: 'ConfeccIA' })
  d.store.cutlist.setCut({ cut: 2, from: 'fabric' })
  return d.part
})

/** Sesgo para rematar el escote (y las sisas, sin manga), cortado al bies. */
const bias = parte('bias', (d) => {
  const c = elCuerpo(d)
  const escote = 2 * (largo(c.delantero.escote) + largo(c.espalda.escote))
  const sinManga = d.options.manga === 'sisa'
  const L = Math.round(escote + (sinManga ? 2 * sisaTotal(c) : 0) + 100)
  const w = 35
  pieza(d, [{ a: pt(0, 0), b: pt(w, 0) }, { a: pt(w, 0), b: pt(w, L) }, { a: pt(w, L), b: pt(0, L) }, { a: pt(0, L), b: pt(0, 0) }], { alDoblez: false })
  d.macro('grainline', { from: punto(d, pt(w / 2, 20)), to: punto(d, pt(w / 2, L - 20)) })
  d.macro('title', { at: punto(d, pt(w / 2, L * 0.3)), nr: 6, title: sinManga ? 'biasSisa' : 'biasEscote', rotation: 90, scale: 0.4, brand: 'ConfeccIA' })
  d.store.cutlist.setCut({ cut: 1, from: 'fabric', onBias: true })
  return d.part
})

const pocketBag = parte('pocketBag', (d) => {
  if (d.options.bolsillos !== 'costura') return d.part.hide()
  pieza(d, BOLSA, { alDoblez: false, clase: 'lining' })
  d.macro('grainline', { from: punto(d, pt(85, 20)), to: punto(d, pt(85, 210)) })
  d.macro('title', { at: punto(d, pt(85, 100)), nr: 7, title: 'pocketBag', scale: 0.5, brand: 'ConfeccIA' })
  d.store.cutlist.setCut({ cut: 4, from: 'lining' })
  return d.part
})

export const about = {
  id: SLUG,
  name: 'Vestido a tu medida (creador)',
  design: 'ConfeccIA',
  code: 'ConfeccIA',
  description: 'Vestido de cuerpo con pinzas, escote y manga a elegir, y falda unida en la cintura o en corte imperio.',
  difficulty: 3,
  tags: ['dress'],
  techniques: ['darts', 'zipper', 'sleeves'],
  version: '1.0.0',
}

export default new Design({ data: about, parts: [bodiceFront, bodiceBack, sleeve, skirtFront, skirtBack, bias, pocketBag] }) as unknown
