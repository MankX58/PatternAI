import { describe, expect, it } from 'vitest'
import { OPCIONES, planoVestidoBano } from '../../src/planos/vestido-bano.ts'

describe('plano paramétrico del vestido de baño', () => {
  it('cada valor de cada opción cambia el dibujo', () => {
    for (const [k, vals] of Object.entries(OPCIONES)) {
      const svgs = new Set(vals.map((v) => planoVestidoBano({ [k]: v }).svg))
      expect(svgs.size, k).toBe(vals.length)
    }
  })

  it('numera las especificaciones en orden y las dibuja sobre el plano', () => {
    const { svg, callouts } = planoVestidoBano({ escote: 'corazon', tirante: 'halter' })
    expect(callouts.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(callouts[0]!.titulo).toBe('Escote corazón')
    expect(callouts.at(-1)!.titulo).toBe('Amarre en la nuca')
    for (const c of callouts) expect(svg).toContain(`>${c.n}</text>`)
    expect(planoVestidoBano().callouts).toHaveLength(7)
    expect(svg).not.toMatch(/NaN|undefined/)
  })
})
