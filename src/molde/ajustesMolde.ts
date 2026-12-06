// Ajustes de la prueba (4e) sobre el molde ya dibujado. Se reescribe el SVG de FreeSewing (caminos, textos, piquetes
// y rótulos) en vez de redibujar el diseño: así la impresión, la tizada y el proyector usan el molde ajustado sin
// saber nada de ajustes. Puro: se prueba en Node.
import type { AjusteMolde } from '../../shared/schemas/ajustes.ts'
import type { Pieza, Resultado } from './motor.ts'

type F = (x: number, y: number) => [number, number]
interface Caja { x0: number; y0: number; x1: number; y1: number }

const NUM = String.raw`-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?`
const PAR = new RegExp(`(${NUM}),(${NUM})`, 'g')
const XY = new RegExp(String.raw`\s(c?)x="(${NUM})" c?y="(${NUM})"`, 'g')
const ROTAR = new RegExp(String.raw`rotate\((${NUM}) (${NUM}) (${NUM})\)`, 'g')
const PIQUETE = new RegExp(String.raw`translate\((${NUM}), (${NUM})\) scale\((${NUM})\) translate\((${NUM}), (${NUM})\)`, 'g')
const GRUPO = new RegExp(String.raw`<g id="([^"]+)"\s+transform="translate\((${NUM}),\s*(${NUM})\)">`, 'g')
const r2 = (n: number) => Math.round(n * 100) / 100
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)

/** Cómo se mueve cada punto del molde (en mm del molde) con un ajuste; sin deformación si solo agrega una marca. */
function deformacion(a: AjusteMolde, p: Pieza): F | undefined {
  if (a.tipo === 'largo') {
    const yL = p.y + a.y
    return (x, y) => [x, y <= yL ? y : a.mm >= 0 ? y + a.mm : Math.max(yL, y + a.mm)]
  }
  if (a.tipo === 'ancho') {
    const xL = p.x + a.x
    return (x, y) => {
      if (x <= xL) return [x, y]
      const t = Math.min(1, Math.max(0, (y - p.y) / p.alto))
      const dx = a.arriba + (a.abajo - a.arriba) * t
      return [dx >= 0 ? x + dx : Math.max(xL, x + dx), y]
    }
  }
  if (a.tipo === 'zona') {
    const [cx, cy] = [p.x + a.x, p.y + a.y]
    return (x, y) => {
      const d = Math.hypot(x - cx, y - cy) / a.r
      if (d >= 1) return [x, y]
      const w = (1 - d * d) ** 2 // se desvanece hacia el borde: la curva queda suave
      return [x + a.dx * w, y + a.dy * w]
    }
  }
  return undefined
}

/** Reescribe las coordenadas de un trozo del SVG cuyo origen está en (ox, oy) del molde. */
function mover(texto: string, f: F, ox: number, oy: number): string {
  const g = (x: string, y: string) => {
    const [a, b] = f(Number(x) + ox, Number(y) + oy)
    return [r2(a - ox), r2(b - oy)] as const
  }
  return texto
    .replace(/\sd="([^"]*)"/g, (_, d: string) => ` d="${d.replace(PAR, (_m, x: string, y: string) => g(x, y).join(','))}"`)
    .replace(XY, (_m, c: string, x: string, y: string) => {
      const [a, b] = g(x, y)
      return ` ${c}x="${a}" ${c}y="${b}"`
    })
    .replace(ROTAR, (_m, deg: string, x: string, y: string) => {
      const [a, b] = g(x, y)
      return `rotate(${deg} ${a} ${b})`
    })
    .replace(PIQUETE, (_m, x: string, y: string, s: string) => {
      const [a, b] = g(x, y)
      return `translate(${a}, ${b}) scale(${s}) translate(${-a}, ${-b})`
    })
}

/** Recorre el contenido de una pieza: cada parte (una por talla) con su translate; lo que está fuera, con el de la pieza. */
function porPartes(tramo: string, tx: number, ty: number, fn: (texto: string, ox: number, oy: number) => string): string {
  let out = ''
  let i = 0
  for (const m of tramo.matchAll(GRUPO)) {
    const fin = tramo.indexOf(`<!-- end of group #${m[1]} -->`, m.index)
    if (fin < 0 || m.index < i) continue
    const dentro = m.index + m[0].length
    out += fn(tramo.slice(i, m.index), tx, ty) + m[0] + fn(tramo.slice(dentro, fin), tx + Number(m[2]), ty + Number(m[3]))
    i = fin
  }
  return out + fn(tramo.slice(i), tx, ty)
}

/** Caja de todos los caminos de un trozo, en mm del molde. */
function cajaDe(tramo: string, tx: number, ty: number): Caja {
  const c = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  porPartes(tramo, tx, ty, (texto, ox, oy) => {
    for (const [, d] of texto.matchAll(/\sd="([^"]*)"/g))
      for (const [, x, y] of (d ?? '').matchAll(PAR)) {
        const [X, Y] = [Number(x) + ox, Number(y) + oy]
        ;[c.x0, c.y0, c.x1, c.y1] = [Math.min(c.x0, X), Math.min(c.y0, Y), Math.max(c.x1, X), Math.max(c.y1, Y)]
      }
    return texto
  })
  return c
}

/** Marca nueva en las coordenadas de la pieza (origen en su caja: x0, y0). */
function marca(a: AjusteMolde, x0: number, y0: number, conPiquete: boolean): string {
  if (a.tipo === 'piquete') {
    const [x, y] = [r2(x0 + a.x), r2(y0 + a.y)]
    return conPiquete ? `<use x="${x}" y="${y}" xlink:href="#notch"></use>` : `<circle cx="${x}" cy="${y}" r="2.5" class="note"></circle>`
  }
  if (a.tipo === 'texto') return `<text x="${r2(x0 + a.x)}" y="${r2(y0 + a.y)}" class="text-lg fill-note center"><tspan>${esc(a.texto)}</tspan></text>`
  if (a.tipo === 'hilo') {
    const x = r2(x0 + a.x)
    return `<path class="note" marker-start="url(#grainlineFrom)" marker-end="url(#grainlineTo)" d="M ${x},${r2(y0 + a.y0)} L ${x},${r2(y0 + a.y1)}"></path>`
  }
  return ''
}

/** Corre el grupo de una pieza (su translate) en el SVG. */
function trasladar(svg: string, id: string, dx: number, dy: number): string {
  if (Math.abs(dx) < 0.005 && Math.abs(dy) < 0.005) return svg
  return svg.replace(new RegExp(String.raw`(<g id="${escRe(id)}"\s+transform="translate\()(${NUM}),\s*(${NUM})\)">`), (_m, ini: string, tx: string, ty: string) => `${ini}${r2(Number(tx) + dx)}, ${r2(Number(ty) + dy)})">`)
}

/**
 * Hace lugar para una pieza que creció hacia la derecha o hacia abajo: corre a la derecha las piezas que empiezan
 * más allá de su borde derecho y hacia abajo las que empiezan más abajo de su borde de abajo. El resto del molde
 * queda donde FreeSewing lo puso, así que las piezas no se pisan y la hoja crece solo lo que creció la pieza.
 */
function hacerLugar(r: Resultado, antes: Pieza, despues: Pieza): Resultado {
  const [dw, dh] = [Math.max(0, despues.ancho - antes.ancho), Math.max(0, despues.alto - antes.alto)]
  const [der, abajo] = [antes.x + antes.ancho - 0.01, antes.y + antes.alto - 0.01]
  const piezas = r.piezas.map((q) => (q.id === antes.id ? despues : { ...q, x: q.x + (q.x >= der ? dw : 0), y: q.y + (q.y >= abajo ? dh : 0) }))
  let svg = r.svg
  for (const [i, q] of r.piezas.entries()) if (q.id !== antes.id) svg = trasladar(svg, q.id, (piezas[i]?.x ?? q.x) - q.x, (piezas[i]?.y ?? q.y) - q.y)
  const borde = (ps: Pieza[]) => [Math.max(...ps.map((q) => q.x + q.ancho)), Math.max(...ps.map((q) => q.y + q.alto))]
  const [[w0, h0], [w1, h1]] = [borde(r.piezas), borde(piezas)]
  const [w, h] = [r2(r.ancho + Math.max(0, (w1 ?? 0) - (w0 ?? 0))), r2(r.alto + Math.max(0, (h1 ?? 0) - (h0 ?? 0)))]
  svg = svg.replace(/width="[\d.]+mm" height="[\d.]+mm" viewBox="0 0 [\d.]+ [\d.]+"/, `width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}"`)
  return { ...r, svg, piezas, ancho: w, alto: h }
}

function aplicarUno(r: Resultado, a: AjusteMolde): Resultado {
  const p = r.piezas.find((x) => x.id === a.pieza)
  const abre = p && new RegExp(String.raw`<g id="${escRe(p.id)}"\s+transform="translate\((${NUM}),\s*(${NUM})\)">`).exec(r.svg)
  const fin = p && abre ? r.svg.indexOf(`<!-- end of group #${p.id} -->`, abre.index) : -1
  if (!p || !abre || fin < 0) return r // la pieza ya no está (otra opción la quitó): el ajuste no hace nada
  const [tx, ty] = [Number(abre[1]), Number(abre[2])]
  const ini = abre.index + abre[0].length
  const antes = r.svg.slice(ini, fin)
  const f = deformacion(a, p)
  const despues = f ? porPartes(antes, tx, ty, (texto, ox, oy) => mover(texto, f, ox, oy)) : marca(a, p.x - tx, p.y - ty, r.svg.includes('id="notch"')) + antes
  let svg = r.svg.slice(0, ini) + despues + r.svg.slice(fin)
  if (!f) return { ...r, svg }
  // La pieza queda con su esquina donde estaba (si el ajuste la corrió hacia arriba o a la izquierda, se compensa).
  const [c0, c1] = [cajaDe(antes, tx, ty), cajaDe(despues, tx, ty)]
  svg = trasladar(svg, p.id, c0.x0 - c1.x0, c0.y0 - c1.y0)
  const nueva = { ...p, ancho: p.ancho + c1.x1 - c1.x0 - (c0.x1 - c0.x0), alto: p.alto + c1.y1 - c1.y0 - (c0.y1 - c0.y0) }
  return hacerLugar({ ...r, svg }, p, nueva)
}

/** El molde con los ajustes aplicados en orden (cada uno sobre el resultado del anterior). */
export function aplicarAjustes(r: Resultado, ajustes: readonly AjusteMolde[] | undefined): Resultado {
  return (ajustes ?? []).reduce(aplicarUno, r)
}
