import { expect, test } from 'vitest'
import { guardarCalibracion, leerCalibracion, recalibrar, svgParaProyector } from '../../src/molde/proyector.ts'

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="600mm" height="400mm" viewBox="0 0 600 400"><style>path{stroke:#000}</style><path d="M0 0L10 10"/></svg>'

test('el SVG para proyectar: sin rellenos, líneas claras de grosor fijo y la caja de una pieza', () => {
  const todo = svgParaProyector(SVG, { grosor: 4 })
  expect(todo.caja).toEqual({ x: 0, y: 0, ancho: 600, alto: 400 })
  expect(todo.svg).toContain('stroke-width:4px!important;vector-effect:non-scaling-stroke')
  expect(todo.svg).toContain('*{fill:none!important}')
  const pieza = svgParaProyector(SVG, { grosor: 2, caja: { x: 100, y: 50, ancho: 64, alto: 300 } })
  expect(pieza.svg).toMatch(/<svg [^>]*width="64mm" height="300mm" viewBox="100 50 64 300"/)
  // Sin <style> propio (la tizada), se agrega uno.
  expect(svgParaProyector('<svg width="1mm" height="1mm" viewBox="0 0 1 1"><rect/></svg>', { grosor: 1 }).svg).toMatch(/^<svg [^>]*><style>/)
})

test('calibración: si el cuadro midió 9,5 cm se agranda; queda guardada por proyector', () => {
  expect(recalibrar(4, 9.5)).toBeCloseTo(4.2105, 3)
  expect(recalibrar(4, 0)).toBe(4)
  const mapa = new Map<string, string>()
  const almacen = { getItem: (k: string) => mapa.get(k) ?? null, setItem: (k: string, v: string) => void mapa.set(k, v) }
  expect(leerCalibracion(almacen)).toEqual({ actual: '', perfiles: {} })
  guardarCalibracion({ actual: 'Taller', perfiles: { Taller: 4.2 } }, almacen)
  expect(leerCalibracion(almacen)).toEqual({ actual: 'Taller', perfiles: { Taller: 4.2 } })
  mapa.set('confeccia:proyector', '{"actual":"x","perfiles":{"x":-1}}')
  expect(leerCalibracion(almacen).perfiles).toEqual({})
})
