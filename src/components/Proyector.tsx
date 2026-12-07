// Modo proyector (4b): pantalla completa en negro con el molde (o la tizada) a tamaño real sobre la mesa.
// Primero se calibra con un cuadro de 10 cm (se guarda por proyector en este navegador). Se mueve con el dedo o
// las flechas, se gira de a 90°, se ve una pieza a la vez, se pone en espejo (proyección trasera) y se cambia el
// grosor de las líneas. No usa el servidor.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { PX_MM, guardarCalibracion, leerCalibracion, recalibrar, svgParaProyector, type Caja } from '../molde/proyector.ts'

interface Props {
  svg: string
  /** Piezas del molde (para ver una a la vez); la tizada no las trae. */
  piezas?: (Caja & { nombre: string })[]
  alCerrar: () => void
}

export default function Proyector({ svg, piezas = [], alCerrar }: Props) {
  const { t } = useTranslation()
  const caja = useRef<HTMLDivElement>(null)
  const [cal, setCal] = useState(leerCalibracion)
  const [nombre, setNombre] = useState(() => cal.actual || t('proyector.nombrePorDefecto'))
  const guardado = cal.perfiles[cal.actual]
  const [pxMm, setPxMm] = useState(guardado ?? PX_MM)
  const [calibrando, setCalibrando] = useState(guardado === undefined)
  const [medido, setMedido] = useState('')
  const [pieza, setPieza] = useState(-1)
  const [giro, setGiro] = useState(0)
  const [espejo, setEspejo] = useState(false)
  const [grosor, setGrosor] = useState(3)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [controles, setControles] = useState(true)
  const arrastre = useRef<{ x: number; y: number; px: number; py: number }>(undefined)

  // Pantalla completa al abrir; al salir de ella (Esc), se cierra el proyector. Mientras está abierto, la página de
  // atrás queda `inert` (el foco no se escapa, UI_AUDIT G-04) y al cerrar el foco vuelve al botón que lo abrió.
  useEffect(() => {
    const el = caja.current
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const raiz = document.getElementById('root')
    raiz?.setAttribute('inert', '')
    void el?.requestFullscreen?.().catch(() => undefined)
    el?.focus()
    const salir = () => !document.fullscreenElement && alCerrar()
    document.addEventListener('fullscreenchange', salir)
    return () => {
      document.removeEventListener('fullscreenchange', salir)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
      raiz?.removeAttribute('inert')
      antes?.focus()
    }
  }, [alCerrar])

  const elegida = piezas[pieza]
  const preparado = useMemo(() => svgParaProyector(svg, { grosor, ...(elegida && { caja: elegida }) }), [svg, grosor, elegida])
  const url = useMemo(() => URL.createObjectURL(new Blob([preparado.svg], { type: 'image/svg+xml' })), [preparado])
  useEffect(() => () => URL.revokeObjectURL(url), [url])

  const terminarCalibracion = () => {
    const perfil = nombre.trim().slice(0, 40) || t('proyector.nombrePorDefecto')
    const nueva = { actual: perfil, perfiles: { ...cal.perfiles, [perfil]: pxMm } }
    guardarCalibracion(nueva)
    setCal(nueva)
    setCalibrando(false)
    setMedido('')
  }
  const aplicarMedida = () => {
    const cm = Number(medido.replace(',', '.'))
    if (cm >= 1 && cm <= 100) {
      setPxMm(recalibrar(pxMm, cm))
      setMedido('')
    }
  }
  const usarPerfil = (p: string) => {
    const v = cal.perfiles[p]
    if (v === undefined) return
    setNombre(p)
    setPxMm(v)
    const nueva = { ...cal, actual: p }
    guardarCalibracion(nueva)
    setCal(nueva)
  }

  const paso = 10 * pxMm // 1 cm sobre la mesa
  const teclas = (e: KeyboardEvent) => {
    if (calibrando || (e.target as HTMLElement).closest('input, select')) return
    const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.key]
    if (d) {
      e.preventDefault()
      const k = (e.shiftKey ? 10 : 1) * paso
      setPan((p) => ({ x: p.x + d[0] * k, y: p.y + d[1] * k }))
    } else if (e.key === 'r' || e.key === 'R') setGiro((g) => (g + 90) % 360)
    else if (e.key === 'e' || e.key === 'E') setEspejo((x) => !x)
    else if (e.key === 'h' || e.key === 'H') setControles((x) => !x)
  }
  const bajar = (e: PointerEvent<HTMLDivElement>) => {
    if (calibrando || (e.target as HTMLElement).closest('.proyector-barra')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    arrastre.current = { x: pan.x, y: pan.y, px: e.clientX, py: e.clientY }
  }
  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const a = arrastre.current
    if (a) setPan({ x: a.x + e.clientX - a.px, y: a.y + e.clientY - a.py })
  }

  const w = preparado.caja.ancho * pxMm
  const h = preparado.caja.alto * pxMm
  return createPortal(
    <div ref={caja} className="proyector" role="dialog" aria-modal="true" aria-label={t('proyector.titulo')} tabIndex={-1}
      onKeyDown={teclas} onPointerDown={bajar} onPointerMove={mover} onPointerUp={() => { arrastre.current = undefined }}>
      {calibrando ? (
        <div className="proyector-calibrar">
          <div className="proyector-cuadro" data-testid="cuadro-calibracion" style={{ width: 100 * pxMm, height: 100 * pxMm }}>
            <span>10 cm</span>
          </div>
          <div className="proyector-barra" role="group" aria-label={t('proyector.calibrar')}>
            <p>{t('proyector.calibrarNota')}</p>
            <label>
              <span>{t('proyector.mide')}</span>
              <input inputMode="decimal" value={medido} onChange={(e) => setMedido(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && aplicarMedida()} placeholder="10" />
              <span>cm</span>
            </label>
            <button type="button" onClick={aplicarMedida} disabled={!medido}>{t('proyector.ajustar')}</button>
            <button type="button" aria-label={t('proyector.achicar')} onClick={() => setPxMm(pxMm * 0.995)}>−</button>
            <button type="button" aria-label={t('proyector.agrandar')} onClick={() => setPxMm(pxMm * 1.005)}>+</button>
            <label className="proyector-nombre">
              <span>{t('proyector.nombre')}</span>
              <input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} />
            </label>
            <button type="button" className="proyector-listo" onClick={terminarCalibracion}>{t('proyector.listo')}</button>
            <button type="button" onClick={alCerrar}>{t('proyector.salir')}</button>
          </div>
        </div>
      ) : (
        <>
          <img className="proyector-dibujo" src={url} alt={t('proyector.dibujo')} draggable={false}
            style={{ width: w, height: h, transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) rotate(${giro}deg) scaleX(${espejo ? -1 : 1})` }} />
          {controles ? (
            <div className="proyector-barra" role="toolbar" aria-label={t('proyector.controles')}>
              {piezas.length > 0 && (
                <label>
                  <span className="visualmente-oculto">{t('proyector.pieza')}</span>
                  <select value={pieza} onChange={(e) => { setPieza(Number(e.target.value)); setPan({ x: 0, y: 0 }) }}>
                    <option value={-1}>{t('proyector.todas')}</option>
                    {piezas.map((p, i) => <option key={i} value={i}>{p.nombre}</option>)}
                  </select>
                </label>
              )}
              <button type="button" onClick={() => setGiro((giro + 90) % 360)}>{t('proyector.girar')}</button>
              <button type="button" aria-pressed={espejo} onClick={() => setEspejo(!espejo)}>{t('proyector.espejo')}</button>
              <button type="button" aria-label={t('proyector.menosGrosor')} disabled={grosor <= 1} onClick={() => setGrosor(grosor - 1)}>−</button>
              <span aria-live="polite">{t('proyector.grosor', { px: grosor })}</span>
              <button type="button" aria-label={t('proyector.masGrosor')} disabled={grosor >= 8} onClick={() => setGrosor(grosor + 1)}>+</button>
              <button type="button" onClick={() => setPan({ x: 0, y: 0 })}>{t('proyector.centrar')}</button>
              {Object.keys(cal.perfiles).length > 1 && (
                <label>
                  <span className="visualmente-oculto">{t('proyector.perfil')}</span>
                  <select value={cal.actual} onChange={(e) => usarPerfil(e.target.value)}>
                    {Object.keys(cal.perfiles).map((p) => <option key={p}>{p}</option>)}
                  </select>
                </label>
              )}
              <button type="button" onClick={() => setCalibrando(true)}>{t('proyector.calibrar')}</button>
              <button type="button" onClick={() => setControles(false)}>{t('proyector.ocultar')}</button>
              <button type="button" onClick={alCerrar}>{t('proyector.salir')}</button>
              <p className="proyector-ayuda">{t('proyector.ayuda')}</p>
            </div>
          ) : (
            <button type="button" className="proyector-mostrar" onClick={() => setControles(true)} aria-label={t('proyector.mostrar')}>⋯</button>
          )}
        </>
      )}
    </div>,
    document.body,
  )
}
