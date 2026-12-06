// Plano paramétrico propio (MIT) del creador de faldas y vestidos (4d): frente y espalda que cambian con las mismas
// opciones del molde. Mismo método que el del vestido de baño: la mitad derecha de cada vista en coordenadas locales
// (x = 0 en el centro), repetida en espejo; lo que no es simétrico (cremallera, costura del centro) va aparte. Sin <use>:
// con varios planos en una misma página, los id se cruzarían.
import type { Croquis } from '../../shared/schemas/ficha.ts'
import { FALDA_POR_DEFECTO, VESTIDO_POR_DEFECTO, type OpcionesFalda, type OpcionesVestido } from './opciones-creador.ts'
import type { Callout } from './vestido-bano.ts'

const ANCHO = 440
const ALTO = 290
const F = 110 // centro del frente
const E = 330 // centro de la espalda
type P = [number, number]
type Vista = 'frente' | 'espalda'
/** Especificación: punto en coordenadas locales de la vista y lado donde va el número (-1 izquierda, 1 derecha). */
interface Spec { vista: Vista; x: number; y: number; lado: -1 | 1; titulo: string; descripcion: string }

const FINO = 'stroke-width="0.8"'
const PESPUNTE = 'stroke-width="0.7" stroke-dasharray="2.4,1.6"'
const linea = (d: string, estilo = FINO) => `<path d="${d}" ${estilo}/>`

/** x de una silueta (polilínea de arriba abajo) en la altura y; fuera de su rango, 0. */
function xEn(sil: P[], y: number): number {
  for (let i = 1; i < sil.length; i++) {
    const [[x0, y0], [x1, y1]] = [sil[i - 1] as P, sil[i] as P]
    if (y >= y0 && y <= y1) return y1 === y0 ? Math.max(x0, x1) : x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)
  }
  return 0
}

const ESTILOS: Record<string, string> = {
  recta: 'Falda recta', lapiz: 'Falda lápiz', a: 'Falda en A', evase: 'Falda evasé', semicircular: 'Falda semicircular',
  circular: 'Falda circular', prenses: 'Falda con prenses', godets: 'Falda con godets',
}
const LARGOS: Record<string, string> = { mini: 'mini', rodilla: 'a la rodilla', midi: 'midi', tobillo: 'al tobillo' }
const circular = (estilo: string) => estilo === 'semicircular' || estilo === 'circular'
const ruedoSpec = (estilo: string, largo: string): Pick<Spec, 'titulo' | 'descripcion'> =>
  circular(estilo)
    ? { titulo: `Ruedo angosto, ${LARGOS[largo]}`, descripcion: 'Ruedo de 1 cm doblado dos veces; dejar colgar la prenda 24 horas antes de emparejarlo.' }
    : { titulo: `Ruedo, ${LARGOS[largo]}`, descripcion: 'Ruedo de 1 cm doblado dos veces, con pespunte.' }
const PRENSES = 'Cuatro prenses adelante y cuatro atrás, pespuntados desde la cintura hasta media cadera.'

/**
 * Mitad de una falda desde arriba (cintura o corte imperio, `t`) por la cadera (`c`) hasta el ruedo en `yR`.
 * `lado` sigue el contorno desde t; `ruedo(dy)` va del costado al centro (dy corre la línea, para el pespunte).
 */
function falda(t: P, c: P, yR: number, estilo: string) {
  const [[tx, ty], [hx, hy]] = [t, c]
  const h = yR - hy
  const vuelo: Record<string, number> = { recta: 1, lapiz: -5, a: 0.22 * h, evase: 0.4 * h, prenses: 0.1 * h, godets: 0.3 * h, semicircular: 0.55 * h + 8, circular: 0.8 * h + 12 }
  const xR = Math.min(hx + (vuelo[estilo] ?? 0), 96)
  const caida = circular(estilo) ? 8 : estilo === 'a' || estilo === 'evase' ? 3 : 0.5
  const yS = yR - caida
  const cadera = `C ${tx + 5},${ty + 14} ${hx},${hy - 16} ${hx},${hy}`
  const yG = yR - 0.4 * h // dónde arrancan los godets
  let lado: string
  let sil: P[]
  if (circular(estilo)) {
    lado = `C ${tx + 3},${ty + 25} ${xR - 12},${yS - 50} ${xR},${yS}`
    sil = [t, [tx + (xR - tx) * 0.35, (ty + yS) / 2], [xR, yS]]
  } else if (estilo === 'godets') {
    lado = `${cadera} L ${hx + 1},${yG} L ${xR},${yS}`
    sil = [t, c, [hx + 1, yG], [xR, yS]]
  } else {
    lado = `${cadera} L ${xR},${yS}`
    sil = [t, c, [xR, yS]]
  }
  // Las circulares caen en ondas: el ruedo se dibuja en arcos y de cada unión sube un pliegue.
  const n = estilo === 'circular' ? 4 : 3
  const ondas = (dy: number) =>
    Array.from({ length: n }, (_, i) => {
      const [xa, xb] = [xR * (1 - i / n), xR * (1 - (i + 1) / n)]
      const [ya, yb] = [yS + dy + (caida * i) / n, yS + dy + (caida * (i + 1)) / n]
      return `Q ${(xa + xb) / 2},${(ya + yb) / 2 + 7} ${xb},${yb}`
    }).join(' ')
  const ruedo = (dy: number) => (circular(estilo) ? ondas(dy) : `Q ${xR * 0.45},${yR + dy} 0,${yR + dy}`)
  const yRuedo = (x: number) => yR - caida * (x / xR) ** 2
  let detalles = linea(`M ${xR - 1},${yS - 4} ${ruedo(-4)}`, PESPUNTE)
  if (circular(estilo))
    for (let i = 1; i < n; i++) {
      const xb = xR * (1 - i / n)
      detalles += linea(`M ${xb * 0.55},${ty + (yS - ty) * 0.35} Q ${xb * 0.85},${ty + (yS - ty) * 0.7} ${xb},${yS + (caida * i) / n}`)
    }
  const xPrenses = [tx * 0.22, tx * 0.45]
  if (estilo === 'prenses')
    for (const x of xPrenses) {
      const xb = (x * xR) / tx
      detalles += linea(`M ${x},${ty} L ${xb},${yRuedo(xb)}`) + linea(`M ${x + 2},${ty + 1} L ${x + 2.4},${(ty + hy) / 2}`, PESPUNTE)
    }
  const gx = xR * 0.45
  if (estilo === 'godets') detalles += linea(`M ${gx - 9},${yRuedo(gx - 9)} L ${gx},${yG} L ${gx + 9},${yRuedo(gx + 9)}`)
  return { lado, ruedo, sil, xR, yS, yR, detalles, xPrenses, gx, yG }
}

/** Bolsa de un bolsillo en la costura del costado (punteada: va por dentro). */
const bolsa = (sil: P[], y: number) => {
  const sx = (yy: number) => xEn(sil, yy)
  return linea(`M ${sx(y) - 1},${y} C ${sx(y) - 14},${y + 2} ${sx(y + 20) - 17},${y + 22} ${sx(y + 30) - 9},${y + 31} L ${sx(y + 33) - 1},${y + 33}`, PESPUNTE)
}

interface Dibujo { mitades: Record<Vista, string>; unicos: string; siluetas: Record<Vista, P[][]>; specs: Spec[] }

/** Números afuera de la prenda, a la altura de su punto; si dos del mismo lado quedan encima, el de abajo baja. */
function componer({ mitades, unicos, siluetas, specs }: Dibujo, marcas: boolean) {
  const cx = { frente: F, espalda: E }
  const ancho = (v: Vista, y: number) => Math.max(0, ...siluetas[v].map((s) => xEn(s, y)))
  const callouts: Callout[] = specs.map((s, i) => {
    const lx = Math.min(ANCHO - 9, Math.max(9, cx[s.vista] + s.lado * (ancho(s.vista, s.y) + 14)))
    // La prenda es simétrica: el punto va en la mitad del lado de su número, así la línea no cruza el centro.
    return { n: i + 1, vista: s.vista, x: cx[s.vista] + s.lado * Math.abs(s.x), y: s.y, lx, ly: s.y, titulo: s.titulo, descripcion: s.descripcion }
  })
  const columnas = new Map<string, Callout[]>()
  for (const c of callouts) {
    const k = `${c.vista}${(c.lx ?? 0) < cx[c.vista]}`
    columnas.set(k, [...(columnas.get(k) ?? []), c])
  }
  for (const col of columnas.values()) {
    col.sort((a, b) => a.y - b.y)
    col.forEach((c, i) => {
      const prev = col[i - 1]
      if (prev?.ly !== undefined) c.ly = Math.max(c.y, prev.ly + 18)
    })
  }
  const marcador = (c: Callout) =>
    `<circle cx="${c.x}" cy="${c.y}" r="1.8" fill="currentColor" stroke="none"/>` +
    `<line x1="${c.x}" y1="${c.y}" x2="${c.lx}" y2="${c.ly}" stroke-width="0.6"/>` +
    `<circle cx="${c.lx}" cy="${c.ly}" r="8" fill="#fff" stroke-width="1"/>` +
    `<text x="${c.lx}" y="${(c.ly ?? 0) + 3.2}" text-anchor="middle" font-size="9" font-family="sans-serif" fill="currentColor" stroke="none">${c.n}</text>`
  const vista = (v: Vista) => `<g transform="translate(${cx[v]} 0)">${mitades[v]}</g><g transform="translate(${cx[v]} 0) scale(-1 1)">${mitades[v]}</g>`
  const rotulo = (v: Vista, texto: string) => `<text x="${cx[v]}" y="284" text-anchor="middle" font-size="9" font-family="sans-serif" fill="currentColor" stroke="none">${texto}</text>`
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${ALTO}" color="#1e1b18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
    vista('frente') + vista('espalda') + unicos + (marcas ? callouts.map(marcador).join('') : '') + rotulo('frente', 'Frente') + rotulo('espalda', 'Espalda') +
    `</svg>\n`
  return { svg, callouts }
}

/** Cremallera invisible: la costura con su tirador arriba. */
const cremallera = (x: number, y0: number, y1: number) =>
  linea(`M ${x},${y0} L ${x},${y1}`, PESPUNTE) + `<rect x="${x - 1.4}" y="${y0 + 1}" width="2.8" height="5" rx="1" stroke-width="0.7"/>`

export function planoFalda(opciones: Partial<OpcionesFalda> = {}, { marcas = true } = {}): { svg: string; callouts: Callout[] } {
  const o = { ...FALDA_POR_DEFECTO, ...opciones }
  const elastico = o.remate === 'elastico'
  const t: P = [elastico ? 35 : 33, 34]
  const c: P = [46, 78]
  const f = falda(t, c, { mini: 135, rodilla: 180, midi: 222, tobillo: 264 }[o.largo], o.estilo)
  const [tx, ty] = t
  const banda = o.remate === 'pretina' ? `M 0,26 L ${tx},26 L ${tx},${ty}` : elastico ? `M 0,24 L ${tx},24 L ${tx},${ty}` : `M 0,${ty} L ${tx},${ty}`
  const contorno = `<path d="${banda} ${f.lado} ${f.ruedo(0)}"/>`
  const pinzas = !elastico && !circular(o.estilo) && o.estilo !== 'prenses'
  const xPinza = tx * 0.45
  let comunes = f.detalles + (o.remate === 'vista' ? linea(`M 0,${ty + 6} L ${tx - 1},${ty + 6}`, PESPUNTE) : linea(`M 0,${ty} L ${tx},${ty}`))
  if (elastico) comunes += [5, 11, 17, 23, 29].map((x) => linea(`M ${x},25.5 L ${x + 0.6},${ty - 1.5}`, 'stroke-width="0.5"')).join('') + [8, 18, 28].map((x) => linea(`M ${x},${ty + 1} L ${x + 1},${ty + 7}`, 'stroke-width="0.5"')).join('')
  let frente = contorno + comunes + (o.bolsillos === 'costura' ? bolsa(f.sil, ty + 10) : '') + (pinzas ? linea(`M ${xPinza},${ty} L ${xPinza},${ty + 16}`) : '')
  if (o.bolsillos === 'parche') {
    const y = c[1] - 24
    frente += `<path d="M 18,${y} L 35,${y} L 35,${y + 18} Q 35,${y + 20} 33,${y + 20} L 20,${y + 20} Q 18,${y + 20} 18,${y + 18} Z" ${FINO}/>` + linea(`M 19.5,${y + 2} L 33.5,${y + 2}`, PESPUNTE)
  }
  const espalda = contorno + comunes + (pinzas ? linea(`M ${xPinza},${ty} L ${xPinza},${ty + 22}`) : '')
  // Cierre: con elástico no hay; atrás, costura del centro con cremallera; al costado, en el izquierdo (visto desde atrás).
  let unicos = ''
  if (!elastico && o.cierre === 'atras') unicos = linea(`M ${E},${ty} L ${E},${f.yR}`) + cremallera(E + 2, ty, ty + 40)
  if (!elastico && o.cierre === 'costado') unicos = cremallera(E - xEn(f.sil, ty + 20) + 2, ty, ty + 38)

  const specs: Spec[] = [
    {
      vista: 'frente', x: 0, y: o.remate === 'vista' ? ty + 3 : ty - 4, lado: -1,
      ...{
        pretina: { titulo: 'Pretina', descripcion: 'Pretina de 3,5 cm con entretela, cerrada con botón y ojal.' },
        elastico: { titulo: 'Cintura con elástico', descripcion: 'Jareta con elástico de 3 cm, sin cierre.' },
        vista: { titulo: 'Cintura con vista', descripcion: 'Vista de 6 cm con entretela, volteada hacia adentro.' },
      }[o.remate],
    },
  ]
  if (pinzas) specs.push({ vista: 'frente', x: xPinza, y: ty + 10, lado: -1, titulo: 'Pinzas', descripcion: 'Dos pinzas adelante y dos atrás, planchadas hacia el centro.' })
  if (o.estilo === 'prenses') specs.push({ vista: 'frente', x: f.xPrenses[0] ?? 0, y: ty + 30, lado: -1, titulo: 'Prenses', descripcion: PRENSES })
  if (o.estilo === 'godets') specs.push({ vista: 'frente', x: f.gx, y: (f.yG + f.yS) / 2, lado: 1, titulo: 'Godets', descripcion: 'Cuatro godets de la misma tela en el ruedo, dos adelante y dos atrás.' })
  specs.push({ vista: 'frente', x: c[0], y: c[1], lado: 1, titulo: 'Costura lateral', descripcion: 'Unida con máquina plana y orillada con fileteadora.' })
  if (o.bolsillos === 'costura') specs.push({ vista: 'frente', x: xEn(f.sil, ty + 20) - 4, y: ty + 20, lado: 1, titulo: 'Bolsillos en la costura', descripcion: 'Bolsillos ocultos en las costuras laterales, con bolsa de forro.' })
  if (o.bolsillos === 'parche') specs.push({ vista: 'frente', x: 26, y: c[1] - 14, lado: -1, titulo: 'Bolsillos de parche', descripcion: 'Dos bolsillos de parche adelante, con pespunte a 0,5 cm del borde.' })
  if (!elastico)
    specs.push(
      o.cierre === 'atras'
        ? { vista: 'espalda', x: 0, y: ty + 20, lado: -1, titulo: 'Cremallera invisible atrás', descripcion: 'Cremallera invisible de 20 cm en la costura del centro de la espalda.' }
        : { vista: 'espalda', x: -xEn(f.sil, ty + 20) + 2, y: ty + 20, lado: -1, titulo: 'Cremallera invisible al costado', descripcion: 'Cremallera invisible de 20 cm en el costado izquierdo.' },
    )
  specs.push({ vista: 'frente', x: f.xR - 4, y: f.yS - 2, lado: 1, ...ruedoSpec(o.estilo, o.largo) })
  return componer({ mitades: { frente, espalda }, unicos, siluetas: { frente: [[[tx, 24], ...f.sil]], espalda: [[[tx, 24], ...f.sil]] }, specs }, marcas)
}

const ESCOTES = {
  redondo: { y: 32, nx: 13, ny: 14, d: 'C 8,32 13,24 13,14', titulo: 'Escote redondo' },
  v: { y: 56, nx: 14, ny: 14, d: 'L 14,14', titulo: 'Escote en V' },
  cuadrado: { y: 40, nx: 15, ny: 14, d: 'L 15,40 L 15,14', titulo: 'Escote cuadrado' },
  bote: { y: 21, nx: 24, ny: 13, d: 'C 12,22 20,19 24,13', titulo: 'Escote bote' },
}
const SISA = 'C 34,34 34,50 41,56'
const MANGAS = {
  corta: { afuera: 'C 46,26 52,44 57,62', o: [57, 62] as P, i: [46, 70] as P, adentro: 'C 45,64 43,60 41,56', titulo: 'Manga corta' },
  tresCuartos: { afuera: 'C 48,28 58,80 64,128', o: [64, 128] as P, i: [52, 132] as P, adentro: 'C 50,100 46,72 41,56', titulo: 'Manga tres cuartos' },
  larga: { afuera: 'C 50,30 64,100 72,166', o: [72, 166] as P, i: [60, 170] as P, adentro: 'C 56,120 47,80 41,56', titulo: 'Manga larga' },
}

export function planoVestido(opciones: Partial<OpcionesVestido> = {}, { marcas = true } = {}): { svg: string; callouts: Callout[] } {
  const o = { ...VESTIDO_POR_DEFECTO, ...opciones }
  const imperio = o.union === 'imperio'
  const e = ESCOTES[o.escote]
  const t: P = imperio ? [35, 74] : [31, 100]
  const c: P = [44, 128]
  const f = falda(t, c, { mini: 170, rodilla: 204, midi: 236, tobillo: 266 }[o.largo], o.estilo)
  const [tx, ty] = t
  const costado = imperio ? 'C 40,64 36,70 35,74' : 'C 39,72 31,86 31,100'
  const cuerpo: P[] = [[e.nx, e.ny], [36, 22], [41, 56], t]
  const sil = [...cuerpo, ...f.sil.slice(1)]
  const contorno = (y: number, d: string) => `<path d="M 0,${y} ${d} L 36,22 ${SISA} ${costado} ${f.lado} ${f.ruedo(0)}"/>`
  const espaldaY = o.escote === 'bote' ? 17 : 18
  const escoteEspalda = `C ${e.nx / 2},${espaldaY} ${e.nx},${espaldaY - 1} ${e.nx},${e.ny}`
  const comunes = f.detalles + linea(`M 0,${ty} L ${tx},${ty}`)
  const sesgo = (y: number, d: string) => `<path d="M 0,${y} ${d}" transform="translate(0 3)" ${PESPUNTE}/>`
  const manga = o.manga === 'sisa' ? undefined : MANGAS[o.manga]
  const brazo = manga
    ? `<path fill="#fff" d="M 36,22 ${manga.afuera} L ${manga.i[0]},${manga.i[1]} ${manga.adentro} C 34,50 34,34 36,22"/>` +
      linea(`M ${manga.o[0] - 1.2},${manga.o[1] - 4} L ${manga.i[0] - 0.4},${manga.i[1] - 4}`, PESPUNTE)
    : `<path d="M 36,22 ${SISA}" transform="translate(-3 1)" ${PESPUNTE}/>`
  const pinzaCintura = (x: number, y0: number, y1: number) => linea(`M ${x},${y0} L ${x},${y1}`)
  const frente =
    contorno(e.y, e.d) + comunes + (o.bolsillos === 'costura' ? bolsa(sil, ty + 10) : '') + sesgo(e.y, e.d) + linea(`M ${xEn(cuerpo, 66)},66 L 26,62`) +
    (imperio ? pinzaCintura(14, ty, 62) : pinzaCintura(15, 74, 112)) + brazo
  const espalda = contorno(espaldaY, escoteEspalda) + comunes + sesgo(espaldaY, escoteEspalda) + (imperio ? pinzaCintura(14, ty, 58) : pinzaCintura(14, 66, 114)) + brazo
  const siluetas = [sil, ...(manga ? [[[36, 22], [(36 + manga.o[0]) / 2 + 4, (22 + manga.o[1]) / 2], manga.o] as P[]] : [])]
  const unicos =
    o.cierre === 'atras'
      ? linea(`M ${E},${espaldaY} L ${E},${f.yR}`) + cremallera(E + 2, espaldaY, ty + 18)
      : cremallera(E - xEn(sil, 64) + 2, 64, ty + 16)

  const ESTILO_DESC: Record<string, string> = {
    prenses: PRENSES,
    semicircular: 'Falda de medio círculo, unida al cuerpo sin pinzas.',
    circular: 'Falda de círculo completo, unida al cuerpo sin pinzas.',
  }
  const specs: Spec[] = [
    { vista: 'frente', x: 0, y: e.y, lado: -1, titulo: e.titulo, descripcion: 'Rematado con sesgo de la misma tela, volteado hacia adentro y pespuntado.' },
    manga
      ? { vista: 'frente', x: (36 + manga.o[0]) / 2 + 2, y: (22 + manga.o[1]) / 2 + 6, lado: 1, titulo: manga.titulo, descripcion: 'Montada en la sisa y unida con fileteadora; ruedo de 1 cm doblado dos veces.' }
      : { vista: 'frente', x: 35, y: 40, lado: 1, titulo: 'Sin mangas', descripcion: 'Sisas rematadas con sesgo, como el escote.' },
    { vista: 'frente', x: imperio ? 14 : 15, y: imperio ? 68 : 86, lado: -1, titulo: 'Pinzas', descripcion: 'Pinza de busto en el costado y pinzas de cintura adelante y atrás.' },
    imperio
      ? { vista: 'frente', x: 0, y: ty, lado: -1, titulo: 'Corte imperio', descripcion: 'Cuerpo y falda unidos debajo del busto, costura orillada hacia arriba.' }
      : { vista: 'frente', x: 0, y: ty, lado: -1, titulo: 'Unión en la cintura', descripcion: 'Cuerpo y falda unidos en la cintura, costura orillada hacia arriba.' },
    {
      vista: 'frente', x: o.estilo === 'prenses' ? (f.xPrenses[0] ?? 0) : 0, y: o.estilo === 'prenses' ? ty + 30 : (c[1] + f.yS) / 2, lado: -1,
      titulo: `${ESTILOS[o.estilo]} ${LARGOS[o.largo]}`, descripcion: ESTILO_DESC[o.estilo] ?? 'Falda unida al cuerpo, con las pinzas en línea con las del cuerpo.',
    },
    o.cierre === 'atras'
      ? { vista: 'espalda', x: 0, y: 40, lado: -1, titulo: 'Cremallera invisible atrás', descripcion: 'Cremallera invisible de 55 cm en la costura del centro de la espalda.' }
      : { vista: 'espalda', x: -xEn(sil, 82) + 2, y: 82, lado: -1, titulo: 'Cremallera invisible al costado', descripcion: 'Cremallera invisible de 35 cm en el costado izquierdo.' },
    { vista: 'frente', x: xEn(sil, ty - 16), y: ty - 16, lado: 1, titulo: 'Costura lateral', descripcion: 'Unida con máquina plana y orillada con fileteadora.' },
  ]
  if (o.bolsillos === 'costura') specs.push({ vista: 'frente', x: xEn(sil, ty + 20) - 4, y: ty + 20, lado: 1, titulo: 'Bolsillos en la costura', descripcion: 'Bolsillos ocultos en las costuras laterales, con bolsa de forro.' })
  specs.push({ vista: 'frente', x: f.xR - 4, y: f.yS - 2, lado: 1, ...ruedoSpec(o.estilo, o.largo) })
  return componer({ mitades: { frente, espalda }, unicos, siluetas: { frente: siluetas, espalda: siluetas }, specs }, marcas)
}

/** Los números del plano en el croquis de la ficha (3c): de 0 a 1 sobre el dibujo. */
export const croquisCreador = (callouts: Callout[]): Croquis => ({
  callouts: callouts.map((c) => ({ n: c.n, x: c.x / ANCHO, y: c.y / ALTO, lx: (c.lx ?? c.x) / ANCHO, ly: (c.ly ?? c.y) / ALTO })),
  lupas: [],
})

/** Miniatura de una opción: el plano sin números con ese valor, recortado a la vista que cambia (el cierre se ve atrás). */
export const recorteCreador = (svg: string, k: string) =>
  svg.replace(`viewBox="0 0 ${ANCHO} ${ALTO}"`, `viewBox="${k === 'cierre' ? 220 : 0} 8 220 266"`)
