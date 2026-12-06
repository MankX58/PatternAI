// Ajustes después de la prueba (4e): se toca el molde donde va el ajuste (o se escribe la posición), se elige qué
// hacer y cuánto, y se aplica. Los ajustes quedan en una lista, en orden, y cada uno se puede quitar.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AjusteMolde, TipoAjuste } from '../../shared/schemas/ajustes.ts'
import type { Pieza } from '../molde/motor.ts'

/** Posición en mm desde la esquina de arriba a la izquierda de la caja de la pieza. */
export interface Punto { pieza: string; x: number; y: number }
/** Lo que la mesa dibuja encima del molde mientras se arma un ajuste. */
export interface Guia { tipo: TipoAjuste; punto?: Punto; r: number }

const TIPOS: TipoAjuste[] = ['largo', 'ancho', 'zona', 'piquete', 'texto', 'hilo']
const aCm = (mm: number) => Math.round(mm) / 10
const co = (mm: number) => String(aCm(mm)).replace('.', ',') // en palabras, con coma decimal
const aMm = (cm: number) => Math.round(cm * 10)

interface Props {
  piezas: Pieza[]
  ajustes: AjusteMolde[]
  cambiar: (a: AjusteMolde[]) => void
  guia: Guia
  setGuia: (g: Guia) => void
  /** En un proyecto los ajustes se guardan con la ficha; si no, solo valen mientras la página está abierta. */
  guardable: boolean
}

export default function AjustesMolde({ piezas, ajustes, cambiar, guia, setGuia, guardable }: Props) {
  const { t } = useTranslation()
  const [mas, setMas] = useState(true) // alargar / ensanchar / bajar (true) o lo contrario
  const [cuanto, setCuanto] = useState(2) // cm
  const [abajo, setAbajo] = useState(2) // cm, ensanchar en degradé
  const [texto, setTexto] = useState('')
  const [largoHilo, setLargoHilo] = useState(20) // cm
  const { tipo, punto } = guia
  const pieza = piezas.find((p) => p.id === punto?.pieza)
  const nombre = (id: string) => piezas.find((p) => p.id === id)?.nombre ?? t('ajustes.piezaQuitada')
  const signo = mas ? 1 : -1
  const mover = (p: Partial<Punto>) => pieza && punto && setGuia({ ...guia, punto: { ...punto, ...p } })

  const armar = (): AjusteMolde | undefined => {
    if (!punto || !pieza) return undefined
    const { x, y } = punto
    if (tipo === 'largo') return { tipo, pieza: pieza.id, y, mm: signo * aMm(cuanto) }
    if (tipo === 'ancho') return { tipo, pieza: pieza.id, x, arriba: signo * aMm(cuanto), abajo: signo * aMm(abajo) }
    if (tipo === 'zona') return { tipo, pieza: pieza.id, x, y, r: guia.r, dx: 0, dy: signo * aMm(cuanto) }
    if (tipo === 'texto') return texto.trim() ? { tipo, pieza: pieza.id, x, y, texto: texto.trim().slice(0, 60) } : undefined
    if (tipo === 'hilo') return { tipo, pieza: pieza.id, x, y0: y - aMm(largoHilo) / 2, y1: y + aMm(largoHilo) / 2 }
    return { tipo, pieza: pieza.id, x, y }
  }
  const nuevo = armar()
  const aplicar = () => {
    if (!nuevo) return
    cambiar([...ajustes, nuevo])
    if (tipo === 'texto') setTexto('')
  }

  /** Lo aplicado, en palabras: "Delantero: alargar 3 cm a 25 cm del borde de arriba". */
  const describir = (a: AjusteMolde) => {
    const n = nombre(a.pieza)
    if (a.tipo === 'largo') return t(a.mm >= 0 ? 'ajustes.dice.alargar' : 'ajustes.dice.acortar', { n, cm: co(Math.abs(a.mm)), a: co(a.y) })
    if (a.tipo === 'ancho')
      return t(a.arriba + a.abajo >= 0 ? 'ajustes.dice.ensanchar' : 'ajustes.dice.entallar', { n, arriba: co(Math.abs(a.arriba)), abajo: co(Math.abs(a.abajo)), a: co(a.x) })
    if (a.tipo === 'zona') return t(a.dy >= 0 ? 'ajustes.dice.bajar' : 'ajustes.dice.subir', { n, cm: co(Math.abs(a.dy)), x: co(a.x), y: co(a.y) })
    if (a.tipo === 'texto') return t('ajustes.dice.texto', { n, texto: a.texto })
    if (a.tipo === 'hilo') return t('ajustes.dice.hilo', { n })
    return t('ajustes.dice.piquete', { n, x: co(a.x), y: co(a.y) })
  }

  const numero = (id: string, etiqueta: string, valor: number, poner: (n: number) => void, min = 0, max = 30) => (
    <label className="campo" htmlFor={id}>
      <span>{etiqueta} <span className="medida">cm</span></span>
      <input id={id} type="number" inputMode="decimal" step={0.1} min={min} max={max} value={valor}
        onChange={(e) => { const n = Number(e.target.value); if (e.target.value !== '' && n >= min && n <= max) poner(n) }} />
    </label>
  )
  const sentido = (a: string, b: string) => (
    <fieldset className="segmentado">
      <legend className="visualmente-oculto">{t('ajustes.sentido')}</legend>
      {[true, false].map((v) => (
        <label key={String(v)}>
          <input type="radio" name="ajuste-sentido" checked={mas === v} onChange={() => setMas(v)} />
          <span>{v ? a : b}</span>
        </label>
      ))}
    </fieldset>
  )

  return (
    <div className="ajustes-molde">
      <p className="nota">{t(guardable ? 'ajustes.notaProyecto' : 'ajustes.nota')}</p>
      <fieldset className="opcion-chips ajustes-tipos">
        <legend>{t('ajustes.queHacer')}</legend>
        {TIPOS.map((k) => (
          <label key={k}>
            <input type="radio" name="ajuste-tipo" checked={tipo === k} onChange={() => setGuia({ ...guia, tipo: k })} />
            <span>{t(`ajustes.tipo.${k}`)}</span>
          </label>
        ))}
      </fieldset>

      <p className="nota" aria-live="polite">{pieza ? t(`ajustes.donde.${tipo}`, { n: pieza.nombre }) : t('ajustes.toca')}</p>
      <div className="rejilla-campos">
        <label className="campo" htmlFor="ajuste-pieza">
          <span>{t('ajustes.pieza')}</span>
          <select id="ajuste-pieza" value={pieza?.id ?? ''}
            onChange={(e) => { const p = piezas.find((x) => x.id === e.target.value); setGuia({ ...guia, punto: p && { pieza: p.id, x: Math.round(p.ancho / 2), y: Math.round(p.alto / 2) } }) }}>
            <option value="">{t('ajustes.elegirPieza')}</option>
            {piezas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
        {pieza && punto && tipo !== 'largo' && numero('ajuste-x', t('ajustes.desdeIzquierda'), aCm(punto.x), (n) => mover({ x: aMm(n) }), 0, aCm(pieza.ancho))}
        {pieza && punto && tipo !== 'ancho' && numero('ajuste-y', t('ajustes.desdeArriba'), aCm(punto.y), (n) => mover({ y: aMm(n) }), 0, aCm(pieza.alto))}
      </div>

      {tipo === 'largo' && <>{sentido(t('ajustes.alargar'), t('ajustes.acortar'))}{numero('ajuste-cuanto', t('ajustes.cuanto'), cuanto, setCuanto, 0.1)}</>}
      {tipo === 'ancho' && (
        <>
          {sentido(t('ajustes.ensanchar'), t('ajustes.entallar'))}
          <div className="rejilla-campos">
            {numero('ajuste-cuanto', t('ajustes.arriba'), cuanto, setCuanto)}
            {numero('ajuste-abajo', t('ajustes.abajo'), abajo, setAbajo)}
          </div>
        </>
      )}
      {tipo === 'zona' && (
        <>
          {sentido(t('ajustes.bajar'), t('ajustes.subir'))}
          <div className="rejilla-campos">
            {numero('ajuste-cuanto', t('ajustes.cuanto'), cuanto, setCuanto, 0.1, 10)}
            {numero('ajuste-radio', t('ajustes.radio'), aCm(guia.r), (n) => setGuia({ ...guia, r: aMm(n) }), 1, 30)}
          </div>
        </>
      )}
      {tipo === 'texto' && (
        <label className="campo" htmlFor="ajuste-texto">
          <span>{t('ajustes.texto')}</span>
          <input id="ajuste-texto" maxLength={60} value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
      )}
      {tipo === 'hilo' && numero('ajuste-largo-hilo', t('ajustes.largoHilo'), largoHilo, setLargoHilo, 2, 150)}

      <button type="button" className="btn-etiqueta" disabled={!nuevo} onClick={aplicar}>{t('ajustes.aplicar')}</button>

      {ajustes.length > 0 && (
        <>
          <h3 className="ajustes-titulo">{t('ajustes.aplicados', { count: ajustes.length })}</h3>
          <ol className="ajustes-lista">
            {ajustes.map((a, i) => (
              <li key={i}>
                <span>{describir(a)}</span>
                <button type="button" className="btn-icono" data-variante="quitar" aria-label={t('ajustes.quitar', { cual: describir(a) })} onClick={() => cambiar(ajustes.filter((_, j) => j !== i))}>×</button>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}

/** Lo que se dibuja sobre el molde: la caja de la pieza, el punto y la línea o el círculo del ajuste (en mm del molde). */
export function GuiaAjuste({ guia, piezas, ancho, alto }: { guia: Guia; piezas: Pieza[]; ancho: number; alto: number }) {
  const p = piezas.find((x) => x.id === guia.punto?.pieza)
  if (!p || !guia.punto) return null
  const [x, y] = [p.x + guia.punto.x, p.y + guia.punto.y]
  return (
    <svg className="guia-ajuste" viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true">
      <rect x={p.x} y={p.y} width={p.ancho} height={p.alto} className="guia-caja" />
      {guia.tipo === 'largo' && <line x1={p.x} x2={p.x + p.ancho} y1={y} y2={y} className="guia-linea" />}
      {guia.tipo === 'ancho' && <line x1={x} x2={x} y1={p.y} y2={p.y + p.alto} className="guia-linea" />}
      {guia.tipo === 'zona' && <circle cx={x} cy={y} r={guia.r} className="guia-linea" />}
      <circle cx={x} cy={y} r={3} className="guia-punto" />
    </svg>
  )
}
