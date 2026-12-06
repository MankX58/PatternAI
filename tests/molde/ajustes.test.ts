// Ajustes de la prueba (4e): el molde cambia en lo pedido y nada más.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ajustesMolde, type AjusteMolde } from '../../shared/schemas/ajustes.ts'
import { aplicarAjustes } from '../../src/molde/ajustesMolde.ts'
import { dibujar, type Diccionario, type Disenho, type Resultado } from '../../src/molde/motor.ts'
import { TALLAS } from '../../src/molde/tallas.ts'
import { trazosDe } from '../../src/molde/tizada.ts'
import Falda from '../../src/molde/propios/falda-creador.ts'
import Vestido from '../../src/molde/propios/vestido-creador.ts'

const leer = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T
const dic = (s: string) =>
  ({ es: leer(`catalog/i18n-es/${s}.json`), en: {}, anotaciones: leer('catalog/i18n-es/plugin-annotations.json'), piezas: leer('catalog/i18n-es/_piezas.json'), opciones: {} }) as unknown as Diccionario
const medidas = TALLAS.find((t) => t.id === 'dama-M')!.medidas
const falda = dibujar(Falda as Disenho, 'falda-creador', { measurements: medidas, options: {}, sa: 10 }, dic('falda-creador'))
const vestido = dibujar(Vestido as Disenho, 'vestido-creador', { measurements: medidas, options: {}, sa: 10 }, dic('vestido-creador'))
const DEL = 'fs-stack-falda-creador.front'
const pieza = (r: Resultado, id: string) => r.piezas.find((p) => p.id === id)!

/** Caja del contorno (sin margen) de una pieza, leída como la lee la tizada. */
function contorno(r: Resultado, id: string) {
  const pts = (trazosDe(r.svg, r.piezas).get(id) ?? []).filter((t) => !t.margen).flatMap((t) => t.puntos)
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  return { ancho: Math.max(...xs) - Math.min(...xs), alto: Math.max(...ys) - Math.min(...ys), pts }
}

const seSolapan = (r: Resultado) =>
  r.piezas.some((a, i) => r.piezas.slice(i + 1).some((b) => a.x < b.x + b.ancho && b.x < a.x + a.ancho && a.y < b.y + b.alto && b.y < a.y + a.alto))

describe('ajustes del molde', () => {
  it('sin ajustes el molde queda igual', () => {
    expect(aplicarAjustes(falda, [])).toBe(falda)
    expect(aplicarAjustes(falda, undefined)).toBe(falda)
  })

  it('alargar 3 cm a media pieza: la pieza crece 3 cm de alto y nada más', () => {
    const p = pieza(falda, DEL)
    const r = aplicarAjustes(falda, [{ tipo: 'largo', pieza: DEL, y: p.alto / 2, mm: 30 }])
    const [antes, despues] = [contorno(falda, DEL), contorno(r, DEL)]
    expect(despues.alto - antes.alto).toBeCloseTo(30, 1)
    expect(despues.ancho).toBeCloseTo(antes.ancho, 1)
    expect(pieza(r, DEL).alto - p.alto).toBeCloseTo(30, 1)
    // Las demás piezas no cambian de tamaño ni de forma.
    for (const q of falda.piezas.filter((x) => x.id !== DEL)) {
      expect(pieza(r, q.id).ancho).toBeCloseTo(q.ancho, 6)
      expect(pieza(r, q.id).alto).toBeCloseTo(q.alto, 6)
      expect(contorno(r, q.id).alto).toBeCloseTo(contorno(falda, q.id).alto, 6)
    }
    expect(seSolapan(r)).toBe(false)
    // La hoja crece a lo sumo lo que creció la pieza: las demás se corren, no se reacomodan.
    expect(r.alto - falda.alto).toBeGreaterThanOrEqual(0)
    expect(r.alto - falda.alto).toBeLessThanOrEqual(30.01)
    expect(r.ancho).toBe(falda.ancho)
  })

  it('acortar 2 cm: la pieza baja 2 cm de alto', () => {
    const p = pieza(falda, DEL)
    const r = aplicarAjustes(falda, [{ tipo: 'largo', pieza: DEL, y: p.alto * 0.6, mm: -20 }])
    expect(contorno(falda, DEL).alto - contorno(r, DEL).alto).toBeCloseTo(20, 1)
    expect(contorno(r, DEL).ancho).toBeCloseTo(contorno(falda, DEL).ancho, 1)
  })

  it('ensanchar en degradé: 1 cm arriba y 3 cm abajo', () => {
    const p = pieza(falda, DEL)
    const r = aplicarAjustes(falda, [{ tipo: 'ancho', pieza: DEL, x: p.ancho / 2, arriba: 10, abajo: 30 }])
    const [antes, despues] = [contorno(falda, DEL), contorno(r, DEL)]
    expect(despues.alto).toBeCloseTo(antes.alto, 1)
    expect(despues.ancho - antes.ancho).toBeGreaterThan(25)
    expect(despues.ancho - antes.ancho).toBeLessThanOrEqual(30.01)
  })

  it('bajar el escote 2 cm: baja el centro del escote y el hombro no se mueve', () => {
    const id = 'fs-stack-vestido-creador.bodiceFront'
    const p = pieza(vestido, id)
    const { pts } = contorno(vestido, id)
    const xMin = Math.min(...pts.map((q) => q[0]))
    // Centro del escote: el punto más alto del doblez (x mínima).
    const centro = pts.filter((q) => Math.abs(q[0] - xMin) < 0.01).sort((a, b) => a[1] - b[1])[0]!
    const hombro = pts.reduce((a, b) => (b[1] < a[1] ? b : a)) // el punto más alto de la pieza es el del cuello
    const r = aplicarAjustes(vestido, [{ tipo: 'zona', pieza: id, x: centro[0] - p.x, y: centro[1] - p.y, r: 60, dx: 0, dy: 20 }])
    const dPieza = [pieza(r, id).x - p.x, pieza(r, id).y - p.y]
    const nuevos = contorno(r, id).pts.map((q) => [q[0] - dPieza[0]!, q[1] - dPieza[1]!] as const)
    const centroNuevo = nuevos.filter((q) => Math.abs(q[0] - xMin) < 0.01).sort((a, b) => a[1] - b[1])[0]!
    expect(centroNuevo[1] - centro[1]).toBeCloseTo(20, 0)
    expect(nuevos.some((q) => Math.hypot(q[0] - hombro[0], q[1] - hombro[1]) < 0.5) || Math.hypot(hombro[0] - centro[0], hombro[1] - centro[1]) < 60).toBe(true)
  })

  it('las marcas se agregan dentro de la pieza y el texto va escapado', () => {
    const r = aplicarAjustes(falda, [
      { tipo: 'piquete', pieza: DEL, x: 50, y: 100 },
      { tipo: 'texto', pieza: DEL, x: 80, y: 200, texto: 'Bolsillo <aquí> & "allá"' },
      { tipo: 'hilo', pieza: DEL, x: 120, y0: 100, y1: 400 },
    ])
    const grupo = r.svg.slice(r.svg.indexOf(`<g id="${DEL}"`), r.svg.indexOf(`<!-- end of group #${DEL} -->`))
    expect(grupo).toContain('xlink:href="#notch"')
    expect(grupo).toContain('Bolsillo &lt;aquí&gt; &amp; &quot;allá&quot;')
    expect(grupo).toContain('marker-start="url(#grainlineFrom)"')
    expect(r.piezas).toEqual(falda.piezas) // las marcas no cambian el tamaño
  })

  it('un ajuste de una pieza que ya no está no hace nada', () => {
    expect(aplicarAjustes(falda, [{ tipo: 'largo', pieza: 'fs-stack-falda-creador.godet', y: 10, mm: 30 }])).toBe(falda)
  })

  it('el esquema rechaza cantidades fuera de rango y tipos desconocidos', () => {
    const bien: AjusteMolde[] = [{ tipo: 'largo', pieza: DEL, y: 100, mm: 30 }]
    expect(ajustesMolde.safeParse(bien).success).toBe(true)
    expect(ajustesMolde.safeParse([{ tipo: 'largo', pieza: DEL, y: 100, mm: 3000 }]).success).toBe(false)
    expect(ajustesMolde.safeParse([{ tipo: 'borrar', pieza: DEL }]).success).toBe(false)
  })
})
