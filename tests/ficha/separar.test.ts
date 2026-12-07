import { expect, it } from 'vitest'
import { separar } from '../../src/lib/separar.ts'

it('separa los alfileres que caen encima y deja quietos los demás', () => {
  const r = separar([{ n: 1, x: 0.5, y: 0.5 }, { n: 2, x: 0.51, y: 0.5 }, { n: 3, x: 0.1, y: 0.9 }], 0.06)
  expect(r[0]).toEqual({ n: 1, x: 0.5, y: 0.5 })
  expect(r[1]?.x).toBeCloseTo(0.57)
  expect(r[2]).toEqual({ n: 3, x: 0.1, y: 0.9 })
})
