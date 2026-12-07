// Compositor del plano (3c): sobre el dibujo base se arrastran los números de las especificaciones (el número y el
// punto que señala) y las lupas A/B/C (zona y tamaño). Todo es botón: con el teclado, las flechas mueven
// (Mayús = paso largo); en el celular, lo último que se tocó se mueve también con la cruceta. El PNG para el Excel lo
// arma `componerPlano` en el editor.
import { useRef, useState, type KeyboardEvent, type PointerEvent as PE } from 'react'
import { useTranslation } from 'react-i18next'
import { LETRAS_LUPA, type Croquis, type FichaDoc } from '../../shared/schemas/ficha.ts'
import Cruceta from './Cruceta.tsx'

interface Props {
  src: string
  croquis: Croquis
  specs: FichaDoc['specs']
  cambiar: (c: Croquis) => void
}

const fijar = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, Math.round(v * 1000) / 1000))
const FLECHAS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
/** Lo que se mueve: el punto o el número de una especificación, la zona o el tamaño de una lupa. */
type Activo = { tipo: 'punto' | 'numero' | 'lupa' | 'tirador'; i: number }

export default function CompositorPlano({ src, croquis, specs, cambiar }: Props) {
  const { t } = useTranslation()
  const caja = useRef<HTMLDivElement>(null)
  const [aspecto, setAspecto] = useState(0.75) // alto / ancho del dibujo
  const [activo, setActivo] = useState<Activo>()
  const pct = (v: number) => `${v * 100}%`
  const menor = Math.min(1, aspecto) // lado menor del dibujo, en fracción del ancho

  /** Arrastre con el puntero: `mover` recibe la posición (0–1) dentro del dibujo. */
  const arrastrar = (e: PE<HTMLElement>, mover: (x: number, y: number) => void) => {
    const el = e.currentTarget
    const r = caja.current?.getBoundingClientRect()
    if (!r) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    const mov = (ev: PointerEvent) => mover(fijar((ev.clientX - r.left) / r.width), fijar((ev.clientY - r.top) / r.height))
    el.addEventListener('pointermove', mov)
    el.addEventListener('pointerup', () => el.removeEventListener('pointermove', mov), { once: true })
  }
  const callout = (i: number, c: Partial<Croquis['callouts'][number]>) =>
    cambiar({ ...croquis, callouts: croquis.callouts.map((x, k) => (k === i ? { ...x, ...c } : x)) })
  const lupa = (i: number, l: Partial<Croquis['lupas'][number]>) => cambiar({ ...croquis, lupas: croquis.lupas.map((x, k) => (k === i ? { ...x, ...l } : x)) })
  /** Un paso (dx, dy en fracción del dibujo) de lo que se mueve: lo usan las flechas y la cruceta. */
  const moverPor = ({ tipo, i }: Activo, dx: number, dy: number) => {
    const l = croquis.lupas[i]
    const c = croquis.callouts[i]
    if (tipo === 'lupa' && l) lupa(i, { x: fijar(l.x + dx), y: fijar(l.y + dy) })
    if (tipo === 'tirador' && l) lupa(i, { r: fijar(l.r + (dx || -dy) / 2, 0.02, 0.5) })
    if (tipo === 'punto' && c) callout(i, { x: fijar(c.x + dx), y: fijar(c.y + dy) })
    if (tipo === 'numero' && c) callout(i, { lx: fijar(c.lx + dx), ly: fijar(c.ly + dy) })
  }
  const teclas = (e: KeyboardEvent, a: Activo) => {
    const f = FLECHAS[e.key]
    if (!f) return
    e.preventDefault()
    const paso = e.shiftKey ? 0.05 : 0.01
    moverPor(a, f[0] * paso, f[1] * paso)
  }
  /** Props comunes de lo que se mueve: al tocarlo o enfocarlo queda elegido para la cruceta. */
  const movible = (a: Activo, arrastre: (x: number, y: number) => void) => ({
    'aria-pressed': activo?.tipo === a.tipo && activo.i === a.i,
    onFocus: () => setActivo(a),
    onPointerDown: (e: PE<HTMLElement>) => { setActivo(a); arrastrar(e, arrastre) },
    onKeyDown: (e: KeyboardEvent) => teclas(e, a),
  })
  const etiquetaActivo = ({ tipo, i }: Activo) => {
    const l = croquis.lupas[i]
    const c = croquis.callouts[i]
    const nombre = c && (specs[c.n - 1]?.label || t('plano.sinNombre'))
    if (tipo === 'lupa' || tipo === 'tirador') return l && t(`plano.cruceta.${tipo}`, { letra: l.letra })
    return c && c.n <= specs.length ? t(`plano.cruceta.${tipo}`, { n: c.n, nombre }) : undefined
  }
  const etiqueta = activo && etiquetaActivo(activo)
  const libre = LETRAS_LUPA.find((x) => !croquis.lupas.some((l) => l.letra === x))
  const visibles = croquis.callouts.filter((c) => c.n <= specs.length)

  return (
    <div className="compositor">
      <div className="croquis" ref={caja}>
        <img src={src} alt={t('plano.alt')} onLoad={(e) => setAspecto(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth || 0.75)} draggable={false} />
        <svg className="croquis-lineas" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {visibles.map((c) => <line key={c.n} x1={c.x * 100} y1={c.y * 100} x2={c.lx * 100} y2={c.ly * 100} />)}
        </svg>
        {croquis.lupas.map((l, i) => (
          <div key={l.letra}>
            <button type="button" className="croquis-lupa" style={{ left: pct(l.x), top: pct(l.y), width: pct(2 * l.r * menor) }}
              aria-label={t('plano.moverLupa', { letra: l.letra })} {...movible({ tipo: 'lupa', i }, (x, y) => lupa(i, { x, y }))}>
              <span className="croquis-letra" aria-hidden="true">{l.letra}</span>
            </button>
            <button type="button" className="croquis-tirador" style={{ left: pct(l.x + l.r * menor), top: pct(l.y) }}
              aria-label={t('plano.tamanoLupa', { letra: l.letra })}
              {...movible({ tipo: 'tirador', i }, (x, y) => lupa(i, { r: fijar(Math.hypot(x - l.x, (y - l.y) * aspecto) / menor, 0.02, 0.5) }))} />
          </div>
        ))}
        {visibles.map((c) => {
          const i = croquis.callouts.indexOf(c)
          const nombre = specs[c.n - 1]?.label || t('plano.sinNombre')
          return (
            <div key={c.n}>
              <button type="button" className="croquis-punto" style={{ left: pct(c.x), top: pct(c.y) }}
                aria-label={t('plano.moverPunto', { n: c.n, nombre })} {...movible({ tipo: 'punto', i }, (x, y) => callout(i, { x, y }))} />
              <button type="button" className="croquis-numero" style={{ left: pct(c.lx), top: pct(c.ly) }}
                aria-label={t('plano.moverNumero', { n: c.n, nombre })} {...movible({ tipo: 'numero', i }, (x, y) => callout(i, { lx: x, ly: y }))}>
                {c.n}
              </button>
            </div>
          )
        })}
      </div>
      <p className="nota">{t('plano.ayudaArrastrar')}</p>
      {activo && etiqueta && <Cruceta etiqueta={etiqueta} alMover={(dx, dy) => moverPor(activo, dx * 0.01, dy * 0.01)} />}

      <div className="lupas-lista">
        {croquis.lupas.map((l, i) => (
          <div className="lupa-fila" key={l.letra}>
            <span className="croquis-letra" aria-hidden="true">{l.letra}</span>
            <label className="campo">
              <span>{t('plano.textoLupa', { letra: l.letra })}</span>
              <input value={l.texto} maxLength={140} placeholder={t('plano.textoLupaEjemplo')} onChange={(e) => lupa(i, { texto: e.target.value })} />
            </label>
            <button type="button" className="btn-icono" data-variante="quitar" aria-label={t('plano.quitarLupa', { letra: l.letra })}
              onClick={() => cambiar({ ...croquis, lupas: croquis.lupas.filter((_, k) => k !== i) })}>×</button>
          </div>
        ))}
        {libre && (
          <button type="button" className="btn-herramienta" onClick={() => {
            // Empieza sobre un punto ya señalado (escote, costado…), que suele ser el detalle a ampliar; si no hay, al centro.
            const p = visibles[croquis.lupas.length] ?? visibles[0]
            cambiar({ ...croquis, lupas: [...croquis.lupas, { letra: libre, x: p?.x ?? 0.5, y: p?.y ?? 0.4, r: 0.08, texto: '' }] })
          }}>
            {t('plano.agregarLupa', { letra: libre })}
          </button>
        )}
      </div>
    </div>
  )
}
