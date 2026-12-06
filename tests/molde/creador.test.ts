// Creador de faldas y vestidos (4d): las costuras que se unen miden lo mismo, en todas las opciones.
import { describe, expect, it } from 'vitest'
import * as modelos from '@freesewing/models'
import { CIRCULARES, arco, cuerpo, largo, largoFalda, manga, mitadFalda, type MedidasCuerpo } from '../../src/molde/propios/creador.ts'
import { OPCIONES_FALDA, OPCIONES_VESTIDO } from '../../src/planos/opciones-creador.ts'

const muestras = modelos as unknown as Record<string, Record<string, number>>
const dama = muestras.cisFemaleAdult34!
const caballero = muestras.cisMaleAdult42!

describe('geometría', () => {
  it('un arco de 90° mide un cuarto de circunferencia', () => {
    expect(largo(arco({ x: 0, y: 0 }, 100, 0, Math.PI / 2))).toBeCloseTo((Math.PI * 100) / 2, 0)
    expect(largo(arco({ x: 0, y: 0 }, 100, Math.PI / 2, 0))).toBeCloseTo((Math.PI * 100) / 2, 0)
  })
})

describe('falda', () => {
  const qH = (dama.seat! * 1.04) / 4
  const T = (dama.waist! * 1.02) / 4
  for (const estilo of OPCIONES_FALDA.estilo)
    it(`${estilo}: costados iguales, la cintura mide lo pedido y el ruedo no se cruza`, () => {
      const L = largoFalda('rodilla', dama as never)
      const e = { T, qH, hd: dama.waistToSeat!, L, estilo, pinzaMax: 30, bajaCentro: 10 }
      const f = mitadFalda({ ...e, espalda: false })
      const b = mitadFalda({ ...e, espalda: true })
      expect(largo(f.costado)).toBeCloseTo(largo(b.costado), 6)
      // Arriba, sin la pinza o los prenses, mide el cuarto del contorno (la espalda baja 1 cm en el centro).
      expect(largo(f.arriba) - f.recogido).toBeCloseTo(T, CIRCULARES.includes(estilo) ? 0 : 0)
      expect(Math.abs(largo(b.arriba) - b.recogido - T)).toBeLessThan(1)
      // El centro mide el largo pedido.
      expect(f.centro[0].y - f.centro[1].y).toBeCloseTo(L, 6)
      if (estilo === 'prenses') expect(f.prenses).toHaveLength(4)
      if (estilo === 'godets') expect(f.abertura).toBeDefined()
    })

  it('corte imperio: sin pinzas, el costado se abre del bajo busto a la cadera', () => {
    const f = mitadFalda({ T: (dama.underbust! * 1.02) / 4, qH, hd: dama.waistToUnderbust! + dama.waistToSeat!, L: 700, estilo: 'recta', espalda: false, pinzaMax: 0, bajaCentro: 0 })
    expect(f.pinza).toBeUndefined()
    expect(f.cadera.x).toBeCloseTo(qH, 6)
  })
})

describe('cuerpo del vestido', () => {
  const casos = [['dama', dama], ['caballero', caballero]] as const
  for (const [nombre, m] of casos)
    for (const escote of OPCIONES_VESTIDO.escote)
      for (const imperio of [false, true])
        it(`${nombre}, escote ${escote}${imperio ? ', imperio' : ''}: costados, hombros y cintura cuadran`, () => {
          const c = cuerpo(m as unknown as MedidasCuerpo, { holguraBusto: 0.08, holguraCintura: 0.03, escote, imperio })
          const pc = c.delantero.pinzaCostado
          const abierta = pc ? pc.abajo.y - pc.arriba.y : 0
          expect(largo(c.delantero.costado) - abierta).toBeCloseTo(largo(c.espalda.costado), 6)
          expect(largo([c.delantero.hombro])).toBeCloseTo(largo([c.espalda.hombro]), 6)
          for (const v of [c.delantero, c.espalda]) {
            const pinza = v.pinza.der.x - v.pinza.izq.x
            expect(largo(v.abajo) - pinza).toBeCloseTo(c.qB, 6)
            expect(pinza).toBeGreaterThanOrEqual(0)
            expect(v.pinza.punta.y).toBeLessThan(c.yB) // la punta queda arriba de la costura
          }
          // El escote del delantero queda más abajo que el de la espalda.
          expect(c.delantero.centro[0].y).toBeGreaterThan(c.espalda.centro[0].y)
        })

  for (const tipo of ['corta', 'tresCuartos', 'larga'])
    it(`manga ${tipo}: la copa mide la sisa más un 4 %`, () => {
      const c = cuerpo(dama as unknown as MedidasCuerpo, { holguraBusto: 0.08, holguraCintura: 0.03, escote: 'redondo', imperio: false })
      const sisa = largo(c.delantero.sisa) + largo(c.espalda.sisa)
      const mg = manga(sisa, dama as never, tipo)
      expect(largo(mg.copa) / sisa).toBeCloseTo(1.04, 2)
      expect(mg.alto).toBeGreaterThan(50)
    })
})
