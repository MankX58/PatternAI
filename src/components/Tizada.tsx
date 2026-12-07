// Tizada (4a): las piezas del molde acomodadas en la tela por su contorno, con el largo de tela que gastan.
// La arma el Worker (useTizada); aquí se eligen la tela y el doblez, y se pueden mover o girar piezas a mano
// (arrastrando o con las flechas). Se usa en el molde (una talla) y en la ficha (la curva de tallas).
import { Suspense, lazy, useCallback, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { AjusteMolde } from '../../shared/schemas/ajustes.ts'
import type { Ajustes } from '../molde/motor.ts'
import { Mesa, dOcupada, dPieza, forma, girar180, metrosPorPrenda, rotulo, svgTizada, voltear, type PiezaTizada, type Tizada as TTizada } from '../molde/tizada.ts'
import { useTizada } from '../molde/useMolde.ts'
import Cruceta from './Cruceta.tsx'

const Proyector = lazy(() => import('./Proyector.tsx'))
const ANCHOS = [90, 110, 140, 150, 160]
const co = (n: number, dec = 2) => n.toLocaleString('es-CO', { minimumFractionDigits: dec, maximumFractionDigits: dec })

export interface UsoTizada { tizada: TTizada; metros: number; anchoCm: number }

interface Props {
  slug: string
  nombre: string
  /** El molde en cada talla y cuántas prendas de cada una van en la tizada. */
  tallas: { nombre: string; ajustes: Ajustes; cantidad: number }[]
  /** Ajustes de la prueba sobre el molde (4e). */
  ajustesMolde?: AjusteMolde[]
  /** Molde de una talla: la usuaria elige cuántas prendas. */
  prendasEditable?: boolean
  anchoCm?: number
  /** Prendas del lote (la curva de la ficha), para la tela total. */
  lote?: number
  /** En la ficha: pasa el consumo a la ficha. */
  usar?: (u: UsoTizada) => void
}

export default function Tizada({ slug, nombre, tallas, ajustesMolde, prendasEditable, anchoCm: anchoInicial = 150, lote, usar }: Props) {
  const { t } = useTranslation()
  const [anchoCm, setAnchoCm] = useState(anchoInicial)
  const [doblada, setDoblada] = useState(false)
  const [unSentido, setUnSentido] = useState(false)
  const [material, setMaterial] = useState<string>()
  const [prendas, setPrendas] = useState(1)
  const pedido = useMemo(
    () => (anchoCm >= 30 && anchoCm <= 400
      ? { tallas: tallas.map((x) => ({ ...x, cantidad: prendasEditable ? prendas : x.cantidad })), opciones: { anchoMm: anchoCm * 10, doblada, unSentido, ...(material && { material }) }, ...(ajustesMolde?.length && { ajustesMolde }) }
      : undefined),
    [tallas, ajustesMolde, prendasEditable, prendas, anchoCm, doblada, unSentido, material],
  )
  const { cargando, tizada, error } = useTizada(slug, pedido)

  // Copia editable de lo que acomodó el Worker: se mueve y se gira a mano.
  const [edicion, setEdicion] = useState<{ de: TTizada; piezas: PiezaTizada[] }>()
  const piezas = useMemo(() => (edicion && edicion.de === tizada ? edicion.piezas : tizada?.piezas ?? []), [edicion, tizada])
  const setPiezas = (ps: PiezaTizada[]) => tizada && setEdicion({ de: tizada, piezas: ps })
  const [elegida, setElegida] = useState<number>()
  const [arrastre, setArrastre] = useState<{ i: number; x: number; y: number; ok: boolean }>()
  const [aviso, setAviso] = useState('')
  const [proyectar, setProyectar] = useState(false)
  const cerrarProyector = useCallback(() => setProyectar(false), [])
  const svg = useRef<SVGSVGElement>(null)
  const inicio = useRef<{ px: number; py: number; x: number; y: number }>(undefined)

  const c = tizada?.celda ?? 5
  const A = tizada?.anchoMm ?? 0
  const largo = piezas.reduce((m, p) => Math.max(m, p.y + p.forma.h * c), 0)
  const area = piezas.reduce((s, p) => s + p.forma.area, 0)
  const editada: TTizada | undefined = tizada && { ...tizada, piezas, largoMm: largo, aprovechamiento: largo && A ? area / (A * largo) : 0 }
  const metros = editada ? metrosPorPrenda(editada) : 0
  // Se dibuja un poco más larga que la tizada para poder correr piezas hacia el final.
  const L = Math.max(largo * 1.12, 100)

  /** ¿Cabe la pieza i con esta forma en (x, y) mm, sin pisar las otras? */
  const cabe = (i: number, f: PiezaTizada['forma'], x: number, y: number) => {
    if (!tizada || x < 0 || y < 0 || x / c + f.w > Math.round(A / c)) return false
    if (piezas[i]?.pegada && x !== 0) return false
    const mesa = new Mesa(Math.round(A / c))
    piezas.forEach((p, j) => j !== i && mesa.poner(p.forma, Math.round(p.x / c), Math.round(p.y / c)))
    return mesa.cabe(f, Math.round(x / c), Math.round(y / c)) < 0
  }
  const mover = (i: number, x: number, y: number) => {
    const p = piezas[i]
    if (!p) return
    if (cabe(i, p.forma, x, y)) {
      setPiezas(piezas.map((q, j) => (j === i ? { ...q, x, y } : q)))
      setAviso('')
    } else setAviso(t('tizada.noCabe', { pieza: p.pieza }))
  }
  const girar = (i: number) => {
    const p = piezas[i]
    if (!p) return
    // Contra el doblez se voltea de arriba abajo (el doblez sigue del mismo lado); suelta, se gira 180°.
    const trazos = (p.pegada ? voltear : girar180)(p.trazos)
    const f = forma(trazos, c)
    if (cabe(i, f, p.x, p.y)) {
      setPiezas(piezas.map((q, j) => (j === i ? { ...q, trazos: f.trazos, forma: f } : q)))
      setAviso('')
    } else setAviso(t('tizada.noCabeGirada', { pieza: p.pieza }))
  }

  // Coordenadas: la tizada se calcula con x a lo ancho e y a lo largo, y se ve acostada (girada −90°).
  const enSvg = (e: PointerEvent) => {
    const m = svg.current?.getScreenCTM()?.inverse()
    if (!m) return { px: 0, py: 0 }
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return { px: p.x, py: p.y }
  }
  const alBajar = (e: PointerEvent<SVGGElement>, i: number) => {
    const p = piezas[i]
    if (!p) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setElegida(i)
    inicio.current = { ...enSvg(e), x: p.x, y: p.y }
  }
  const alMover = (e: PointerEvent<SVGGElement>, i: number) => {
    const s = inicio.current
    const p = piezas[i]
    if (!s || !p) return
    const { px, py } = enSvg(e)
    const x = Math.round((s.x - (py - s.py)) / c) * c
    const y = Math.round((s.y + (px - s.px)) / c) * c
    if (x !== arrastre?.x || y !== arrastre?.y) setArrastre({ i, x, y, ok: cabe(i, p.forma, x, y) })
  }
  const alSoltar = () => {
    if (arrastre) mover(arrastre.i, arrastre.x, arrastre.y)
    inicio.current = undefined
    setArrastre(undefined)
  }
  const teclas = (e: KeyboardEvent, i: number) => {
    const p = piezas[i]
    if (!p) return
    const paso = (e.shiftKey ? 10 : 1) * c
    const d = ({ ArrowUp: [paso, 0], ArrowDown: [-paso, 0], ArrowRight: [0, paso], ArrowLeft: [0, -paso] } as Record<string, [number, number]>)[e.key]
    if (d) {
      e.preventDefault()
      mover(i, p.x + d[0], p.y + d[1])
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault()
      if (!unSentido) girar(i)
    }
  }

  const svgDescarga = () => (editada ? svgTizada(editada, { doblez: t('tizada.doblez'), orillo: t('tizada.orillo'), titulo: t('tizada.tituloSvg', { nombre }) }) : '')
  const descargar = () => {
    if (!editada) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([svgDescarga()], { type: 'image/svg+xml' }))
    a.download = `${slug}-tizada-${anchoCm}cm.svg`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  }

  // Lista para el cortador: por talla, cada pieza con cuántas veces se corta.
  const lista = useMemo(() => {
    const m = new Map<string, Map<string, number>>()
    for (const p of piezas) {
      const tt = m.get(p.talla) ?? new Map<string, number>()
      tt.set(p.pieza, (tt.get(p.pieza) ?? 0) + (tizada?.doblada && !p.pegada ? 2 : 1))
      m.set(p.talla, tt)
    }
    return [...m]
  }, [piezas, tizada])

  return (
    <section className="tizada" aria-labelledby="h-tizada">
      {proyectar && editada && (
        <Suspense fallback={null}>
          <Proyector svg={svgDescarga()} alCerrar={cerrarProyector} />
        </Suspense>
      )}
      <h3 id="h-tizada" className="visualmente-oculto">{t('tizada.titulo')}</h3>
      <div className="tizada-controles">
        <label className="campo">
          <span>{t('tizada.ancho')}</span>
          <select value={ANCHOS.includes(anchoCm) ? anchoCm : 'otro'} onChange={(e) => e.target.value !== 'otro' && setAnchoCm(Number(e.target.value))}>
            {ANCHOS.map((a) => <option key={a} value={a}>{t('tizada.anchoCm', { cm: a })}</option>)}
            {!ANCHOS.includes(anchoCm) && <option value="otro">{t('tizada.anchoCm', { cm: anchoCm })}</option>}
          </select>
        </label>
        <fieldset className="segmentado">
          <legend className="visualmente-oculto">{t('tizada.tendido')}</legend>
          {[false, true].map((d) => (
            <label key={String(d)}>
              <input type="radio" name="tizada-doblez" checked={doblada === d} onChange={() => setDoblada(d)} />
              <span>{t(d ? 'tizada.doblada' : 'tizada.abierta')}</span>
            </label>
          ))}
        </fieldset>
        {prendasEditable && (
          <label className="campo campo-corto">
            <span>{t('tizada.prendas')}</span>
            <input type="number" min={1} max={12} value={prendas} onChange={(e) => setPrendas(Math.min(12, Math.max(1, Math.round(Number(e.target.value)) || 1)))} />
          </label>
        )}
        {(tizada?.materiales.length ?? 0) > 1 && (
          <label className="campo">
            <span>{t('tizada.material')}</span>
            <select value={tizada?.material} onChange={(e) => setMaterial(e.target.value)}>
              {tizada?.materiales.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
        )}
        <label className="campo-check">
          <input type="checkbox" checked={unSentido} onChange={(e) => setUnSentido(e.target.checked)} /> {t('tizada.unSentido')}
        </label>
      </div>
      <p className="nota">{t(doblada ? 'tizada.notaDoblada' : 'tizada.notaAbierta')}</p>

      <div className="costura" data-activa={cargando || undefined} aria-hidden="true"><span className="aguja" /></div>
      <p role="status" className="nota">{cargando ? t('tizada.calculando') : aviso}</p>
      {error && <p className="aviso" data-tipo="error" role="alert">{t('tizada.error')}</p>}
      {tizada && tizada.sinLugar.length > 0 && <p className="aviso" role="alert">{t('tizada.sinLugar', { piezas: tizada.sinLugar.join(', ') })}</p>}

      {editada && (
        <>
          <dl className="tizada-cifras">
            <div><dt>{t('tizada.largo')}</dt><dd className="medida">{co(largo / 1000)} m</dd></div>
            <div><dt>{t('tizada.porPrenda')}</dt><dd className="medida">{co(metros)} m</dd></div>
            <div><dt>{t('tizada.aprovechamiento')}</dt><dd className="medida">{Math.round(editada.aprovechamiento * 100)} %</dd></div>
            {lote !== undefined && lote > 0 && <div><dt>{t('tizada.lote', { count: lote })}</dt><dd className="medida">{co(metros * lote)} m</dd></div>}
          </dl>
          <figure className="tizada-tela" data-doblada={tizada?.doblada || undefined}>
            <svg ref={svg} viewBox={`0 0 ${L} ${A}`} style={{ width: `min(100%, calc(58vh * ${(L / A).toFixed(3)}))` }} role="group" aria-label={t('tizada.tela', { ancho: anchoCm, largo: co(largo / 1000) })}>
              <rect className="tizada-fondo" width={L} height={A} />
              <line className="tizada-fin" x1={largo} x2={largo} y1={0} y2={A} />
              <g transform={`translate(0 ${A}) rotate(-90)`}>
                {piezas.map((p, i) => {
                  const ar = arrastre?.i === i ? arrastre : undefined
                  const q = ar ? { ...p, x: ar.x, y: ar.y } : p
                  const texto = `${p.pieza} (${p.talla})`
                  const r = rotulo(q, c, texto)
                  return (
                    <g key={i} className="tizada-pieza" data-elegida={elegida === i || undefined} data-choca={ar && !ar.ok ? true : undefined}
                      tabIndex={0} role="button" aria-label={t('tizada.piezaAria', { pieza: texto })} aria-pressed={elegida === i}
                      onPointerDown={(e) => alBajar(e, i)} onPointerMove={(e) => alMover(e, i)} onPointerUp={alSoltar} onPointerCancel={alSoltar}
                      onFocus={() => setElegida(i)} onKeyDown={(e) => teclas(e, i)}>
                      <path className="tizada-ocupa" d={dOcupada(q, c)} />
                      <path className="tizada-trazo" d={dPieza(q)} />
                      <text x={r.cx} y={r.cy} fontSize={r.tam} transform={`rotate(90 ${r.cx} ${r.cy})`}>{texto}</text>
                    </g>
                  )
                })}
              </g>
            </svg>
            <figcaption className="tizada-orillos">
              <span>{t('tizada.orillo')}</span>
              <span>{t(tizada?.doblada ? 'tizada.doblez' : 'tizada.orillo')}</span>
            </figcaption>
          </figure>
          <p className="nota">{t('tizada.ayudaMover')}</p>
          {elegida !== undefined && piezas[elegida] && (
            // En pantalla la tela está acostada: arriba es +x (a lo ancho) y a la derecha, +y (a lo largo), como las flechas.
            <Cruceta etiqueta={t('tizada.cruceta', { pieza: `${piezas[elegida].pieza} (${piezas[elegida].talla})` })}
              alMover={(dx, dy) => { const p = piezas[elegida]; if (p) mover(elegida, p.x - dy * c, p.y + dx * c) }} />
          )}
          <div className="acciones">
            {usar && <button type="button" className="btn-etiqueta" disabled={cargando || !metros} onClick={() => usar({ tizada: editada, metros, anchoCm })}>{t('tizada.usar')}</button>}
            <button type="button" className="btn-texto" disabled={elegida === undefined || unSentido} onClick={() => elegida !== undefined && girar(elegida)}>{t('tizada.girar')}</button>
            <button type="button" className="btn-texto" disabled={piezas === tizada?.piezas} onClick={() => { setPiezas(tizada?.piezas ?? []); setAviso('') }}>{t('tizada.reacomodar')}</button>
            <button type="button" className="btn-texto" onClick={descargar}>{t('tizada.descargar')}</button>
            <button type="button" className="btn-texto" onClick={() => setProyectar(true)}>{t('proyector.proyectar')}</button>
          </div>
          <details className="tizada-lista">
            <summary>{t('tizada.listaCortador')}</summary>
            {lista.map(([talla, ps]) => (
              <div key={talla}>
                <h4>{t('tizada.talla', { talla })}</h4>
                <ul>{[...ps].map(([pieza, n]) => <li key={pieza}><span>{pieza}</span> <span className="medida">× {n}</span></li>)}</ul>
              </div>
            ))}
          </details>
        </>
      )}
    </section>
  )
}
