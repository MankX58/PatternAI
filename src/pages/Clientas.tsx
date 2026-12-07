// Clientas (4c): las medidas de cada clienta con su historial de tomas (la tabla de tallas de la marca está en Mi taller).
// Las medidas son datos personales: solo las ve la dueña de la cuenta y nunca van a Gemini. Se escriben en cm y
// se guardan en mm (las claves son las de FreeSewing, así el molde las usa tal cual).
import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { MEDIDAS } from '../../catalog/es.ts'
import { conToma, ultimas, type Clienta, type ClientaGuardada } from '../../shared/schemas/clienta.ts'
import { guardarPara, recargarTaller, useTaller } from '../clientas/taller.ts'
import { api } from '../lib/api.ts'
import { avisar, confirmar } from '../lib/avisos.ts'
import { aCm, aMm, enCm, revisarCm } from '../clientas/cm.ts'

/** Las medidas de la figura, en el orden de sus números. */
const PRINCIPALES = ['chest', 'waist', 'seat', 'neck', 'shoulderToShoulder', 'hpsToWaistBack', 'shoulderToWrist', 'inseam']
const OTRAS = Object.keys(MEDIDAS).filter((k) => !PRINCIPALES.includes(k)).sort((a, b) => (MEDIDAS[a] ?? a).localeCompare(MEDIDAS[b] ?? b, 'es'))

const hoy = () => new Date().toLocaleDateString('sv') // AAAA-MM-DD en hora local
const fecha = (iso?: string) => (iso ? new Date(`${iso}T12:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

export default function Clientas() {
  const { t } = useTranslation()
  const taller = useTaller()
  const [abierta, setAbierta] = useState<string>() // id o 'nueva'
  const [nueva, setNueva] = useState<string>() // la recién creada, para avisar que quedó guardada
  const [q, setQ] = useState('')
  const lista = useMemo(() => {
    const s = q.trim().toLocaleLowerCase('es')
    return s ? taller.clientas.filter((c) => c.nombre.toLocaleLowerCase('es').includes(s)) : taller.clientas
  }, [q, taller.clientas])
  const elegida = taller.clientas.find((c) => c.id === abierta)

  return (
    <article className="clientas">
      <h1>{t('clientas.titulo')}</h1>
      <p className="nota">{t('clientas.privacidad')}</p>
      <div className="clientas-cuerpo">
        <section className="clientas-lado" aria-labelledby="h-clientas">
          <div className="clientas-cabeza">
            <h2 id="h-clientas">{t('clientas.lista')}</h2>
            <button type="button" className="btn-etiqueta" onClick={() => setAbierta('nueva')}>{t('clientas.nueva')}</button>
          </div>
          {taller.clientas.length > 6 && (
            <label className="campo">
              <span className="visualmente-oculto">{t('clientas.buscar')}</span>
              <input type="search" value={q} placeholder={t('clientas.buscar')} onChange={(e) => setQ(e.target.value)} />
            </label>
          )}
          {!taller.listo ? (
            <p role="status">{t('clientas.cargando')}</p>
          ) : taller.clientas.length === 0 ? (
            <p className="nota">{t('clientas.vacia')}</p>
          ) : (
            <ul className="clientas-lista">
              {lista.map((c) => (
                <li key={c.id}>
                  <button type="button" aria-current={c.id === abierta || undefined} onClick={() => setAbierta(c.id)}>
                    <strong>{c.nombre}</strong>
                    <small>{c.tomas.length ? t('clientas.ultimaToma', { fecha: fecha(c.tomas.at(-1)?.fecha), count: Object.keys(ultimas(c)).length }) : t('clientas.sinMedidas')}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {abierta && (abierta === 'nueva' || elegida) ? (
          <FichaClienta key={abierta} clienta={elegida} recien={nueva === abierta} alGuardar={(id) => { setNueva(id); setAbierta(id) }} alBorrar={() => setAbierta(undefined)} />
        ) : (
          <section className="clientas-guia" aria-labelledby="h-guia">
            <h2 id="h-guia">{t('clientas.guiaTitulo')}</h2>
            <Guia />
          </section>
        )}
      </div>
      <p className="nota">{t('clientas.tablaEnTaller')} <a href="#/mi-taller">{t('nav.miTaller')}</a>.</p>
    </article>
  )
}

/** Guía de medidas: la figura con los números y cómo tomar cada una. */
function Guia() {
  const { t } = useTranslation()
  return (
    <div className="guia-medidas">
      <Figura />
      <ol>
        {PRINCIPALES.map((k) => (
          <li key={k}><strong>{MEDIDAS[k]}</strong> {t(`clientas.como.${k}`)}</li>
        ))}
      </ol>
    </div>
  )
}

function FichaClienta({ clienta, recien, alGuardar, alBorrar }: { clienta?: ClientaGuardada; recien: boolean; alGuardar: (id: string) => void; alBorrar: () => void }) {
  const { t } = useTranslation()
  const [nombre, setNombre] = useState(clienta?.nombre ?? '')
  const [notas, setNotas] = useState(clienta?.notas ?? '')
  const [cm, setCm] = useState<Record<string, string>>(() => enCm(clienta ? ultimas(clienta) : {}))
  const [estado, setEstado] = useState<'' | 'guardando' | 'guardada' | 'invalida' | 'error'>(recien ? 'guardada' : '')
  // Cada medida se revisa al salir de su campo; al intentar guardar, todas (UI_AUDIT CL-01).
  const [tocados, setTocados] = useState<Set<string>>(() => new Set())
  const errorDe = (k: string) => {
    const r = revisarCm(cm[k] ?? '')
    if (!r) return undefined
    const valor = (cm[k] ?? '').trim()
    return r.sugerencia ? t('clientas.revisar.altaSugerencia', { valor, sugerencia: r.sugerencia }) : t(`clientas.revisar.${r.tipo}`, { valor })
  }
  const visible = (k: string) => (estado === 'invalida' || tocados.has(k) ? errorDe(k) : undefined)
  const errores = [...(nombre.trim() ? [] : ['nombre']), ...[...PRINCIPALES, ...OTRAS].filter((k) => errorDe(k))]
  const campo = (k: string, n?: number) => {
    const error = visible(k)
    return (
      <div key={k} className="campo">
        <label htmlFor={`cl-${k}`}>
          {n !== undefined && <span className="guia-n" aria-hidden="true">{n}</span>}
          {MEDIDAS[k]} <span className="medida">cm</span>
        </label>
        <input id={`cl-${k}`} inputMode="decimal" value={cm[k] ?? ''} aria-invalid={error ? true : undefined} aria-describedby={error ? `cl-${k}-error` : undefined}
          onChange={(e) => setCm({ ...cm, [k]: e.target.value })} onBlur={() => setTocados((x) => new Set(x).add(k))} />
        {error && <p className="error-campo" id={`cl-${k}-error`}>{error}</p>}
      </div>
    )
  }
  /** Lleva a un campo con error (abre "Otras medidas" si está ahí). */
  const irA = (k: string) => {
    const el = document.getElementById(`cl-${k}`)
    el?.closest('details')?.setAttribute('open', '')
    el?.focus()
  }

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    const medidas = aMm(cm)
    if (!medidas || !nombre.trim()) {
      setEstado('invalida')
      const primero = errores[0]
      if (primero) requestAnimationFrame(() => irA(primero))
      return
    }
    const antes = clienta ? ultimas(clienta) : {}
    const iguales = Object.keys(medidas).length === Object.keys(antes).length && Object.entries(medidas).every(([k, v]) => antes[k] === v)
    const tomas = iguales ? clienta?.tomas ?? [] : conToma(clienta?.tomas ?? [], medidas, hoy())
    const datos: Clienta = { nombre: nombre.trim(), notas, tomas }
    setEstado('guardando')
    try {
      const r = clienta ? await api.guardarClienta(clienta.id, datos) : await api.crearClienta(datos)
      await recargarTaller()
      setEstado('guardada')
      alGuardar(r.clienta.id)
    } catch {
      setEstado('error')
    }
  }
  const borrar = async () => {
    if (!clienta) return
    if (!(await confirmar({ titulo: t('clientas.borrarTitulo', { nombre: clienta.nombre }), texto: t('clientas.confirmarBorrar', { nombre: clienta.nombre }), boton: t('clientas.borrar') }))) return
    try {
      await api.borrarClienta(clienta.id)
      await recargarTaller()
      alBorrar()
      avisar(t('clientas.borrada', { nombre: clienta.nombre }))
    } catch {
      setEstado('error')
    }
  }
  const moldePara = () => {
    if (!clienta) return
    guardarPara({ id: clienta.id, nombre: clienta.nombre, medidas: ultimas(clienta) })
    window.location.hash = '#/'
  }
  // Historial: las medidas de las últimas 4 tomas, la más reciente primero.
  const tomas = (clienta?.tomas ?? []).slice(-4).reverse()
  const claves = [...PRINCIPALES, ...OTRAS].filter((k) => tomas.some((x) => x.medidas[k] !== undefined))

  return (
    <section className="clienta" aria-labelledby="h-clienta">
      <form onSubmit={(e) => void guardar(e)}>
        <h2 id="h-clienta">{clienta ? clienta.nombre : t('clientas.nueva')}</h2>
        {estado === 'invalida' && errores.length > 0 && (
          <div className="aviso" data-tipo="error" role="alert">
            <p>{t('clientas.resumenErrores', { count: errores.length })}</p>
            <ul>
              {errores.map((k) => (
                <li key={k}>
                  <button type="button" className="btn-texto" onClick={() => irA(k)}>
                    {k === 'nombre' ? t('clientas.nombre') : `${MEDIDAS[k]}: ${errorDe(k)}`}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="campo">
          <label htmlFor="cl-nombre">{t('clientas.nombre')}</label>
          <input id="cl-nombre" value={nombre} maxLength={80} autoComplete="off" aria-invalid={estado === 'invalida' && !nombre.trim() ? true : undefined}
            aria-describedby={estado === 'invalida' && !nombre.trim() ? 'cl-nombre-error' : undefined} onChange={(e) => setNombre(e.target.value)} />
          {estado === 'invalida' && !nombre.trim() && <p className="error-campo" id="cl-nombre-error">{t('clientas.revisar.nombre')}</p>}
        </div>
        <div className="campo">
          <label htmlFor="cl-notas">{t('clientas.notas')}</label>
          <textarea id="cl-notas" value={notas} maxLength={500} rows={2} aria-describedby="cl-notas-ayuda" onChange={(e) => setNotas(e.target.value)} />
          <small className="nota" id="cl-notas-ayuda">{t('clientas.notasAyuda')}</small>
        </div>
        <div className="guia-medidas">
          <Figura />
          <fieldset className="rejilla-campos">
            <legend>{t('clientas.medidas')}</legend>
            {PRINCIPALES.map((k, i) => campo(k, i + 1))}
          </fieldset>
        </div>
        <details className="clienta-otras">
          <summary>{t('clientas.otras')}</summary>
          <div className="rejilla-campos">{OTRAS.map((k) => campo(k))}</div>
        </details>
        <div className="acciones">
          {/* Recién guardada, lo siguiente es elegirle un diseño: ese pasa a ser el botón principal (UI_AUDIT U-02). */}
          {/* Sin quitar el foco al apretar: si no, el aviso del campo que se deja aparece, corre el botón y el clic se pierde. */}
          <button className={estado === 'guardada' ? 'btn-texto' : 'btn-etiqueta'} disabled={estado === 'guardando'} onMouseDown={(e) => e.preventDefault()}>{estado === 'guardando' ? t('clientas.guardando') : t('clientas.guardar')}</button>
          {clienta && Object.keys(ultimas(clienta)).length > 0 && (
            <button type="button" className={estado === 'guardada' ? 'btn-etiqueta' : 'btn-texto'} onClick={moldePara}>{t('clientas.hacerMolde', { nombre: clienta.nombre })}</button>
          )}
          {clienta && <button type="button" className="btn-texto" data-variante="peligro" onClick={() => void borrar()}>{t('clientas.borrar')}</button>}
        </div>
        <p role="status" className="nota">{estado === 'guardada' ? t('clientas.guardada') : ''}</p>
        {estado === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('clientas.error')}</p>}
      </form>
      {tomas.length > 1 && (
        <details className="clienta-historial">
          <summary>{t('clientas.historial', { count: clienta?.tomas.length ?? 0 })}</summary>
          <table className="tabla" data-densidad="densa">
            <thead>
              <tr>
                <th scope="col">{t('clientas.medida')}</th>
                {tomas.map((x) => <th scope="col" key={x.fecha} className="medida">{fecha(x.fecha)}</th>)}
              </tr>
            </thead>
            <tbody>
              {claves.map((k) => (
                <tr key={k}>
                  <th scope="row">{MEDIDAS[k] ?? k}</th>
                  {tomas.map((x) => <td key={x.fecha} className="medida">{aCm(x.medidas[k])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  )
}

/**
 * Figura de frente con las 8 medidas principales numeradas (los números son los de los campos).
 * Contornos como elipses punteadas; largos como líneas con remates.
 */
function Figura() {
  const { t } = useTranslation()
  // Mitad izquierda del cuerpo; la derecha es su espejo.
  const mitad: [number, number][] = [[92, 52], [91, 60], [62, 70], [52, 92], [42, 196], [50, 200], [60, 112], [67, 116], [74, 164], [63, 208], [64, 250], [74, 330], [78, 396], [96, 396], [97, 330], [100, 246]]
  const d = `M ${mitad.map(([x, y]) => `${x},${y}`).join(' L ')} L ${[...mitad].reverse().slice(1).map(([x, y]) => `${200 - x},${y}`).join(' L ')} Z`
  const n = (k: number, x: number, y: number) => (
    <g key={k} className="figura-n">
      <circle cx={x} cy={y} r="8" />
      <text x={x} y={y + 3.5} textAnchor="middle">{k}</text>
    </g>
  )
  return (
    <svg className="figura-medidas" viewBox="0 0 200 410" role="img" aria-label={t('clientas.figura')}>
      <circle cx="100" cy="30" r="19" className="figura-cuerpo" />
      <path d={d} className="figura-cuerpo" />
      <g className="figura-medida">
        <ellipse cx="100" cy="112" rx="38" ry="5" />
        <ellipse cx="100" cy="164" rx="27" ry="4" />
        <ellipse cx="100" cy="212" rx="38" ry="5" />
        <ellipse cx="100" cy="57" rx="10" ry="3" />
        <path d="M62 66 L138 66 M62 62 v8 M138 62 v8" />
        <path d="M112 58 L112 164 M108 58 h8 M108 164 h8" />
        <path d="M140 70 L160 196 M136 70 h8 M156 196 h8" />
        <path d="M106 248 L114 394 M102 248 h8 M110 394 h8" />
      </g>
      {n(1, 70, 117)}
      {n(2, 82, 168)}
      {n(3, 70, 218)}
      {n(4, 82, 46)}
      {n(5, 54, 62)}
      {n(6, 124, 120)}
      {n(7, 170, 140)}
      {n(8, 126, 330)}
    </svg>
  )
}
