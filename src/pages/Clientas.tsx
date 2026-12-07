// Clientas y tallas (4c): las medidas de cada clienta con su historial de tomas, y la tabla de tallas de la marca.
// Las medidas son datos personales: solo las ve la dueña de la cuenta y nunca van a Gemini. Se escriben en cm y
// se guardan en mm (las claves son las de FreeSewing, así el molde las usa tal cual).
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { MEDIDAS } from '../../catalog/es.ts'
import { conToma, ultimas, type Clienta, type ClientaGuardada } from '../../shared/schemas/clienta.ts'
import { marca as esquemaMarca, type Marca, type TablaTallas } from '../../shared/schemas/marca.ts'
import { guardarPara, recargarTaller, useTaller } from '../clientas/taller.ts'
import { api } from '../lib/api.ts'
import { avisar, confirmar } from '../lib/avisos.ts'
import { TALLAS } from '../molde/tallas.ts'

/** Las medidas de la figura, en el orden de sus números. */
const PRINCIPALES = ['chest', 'waist', 'seat', 'neck', 'shoulderToShoulder', 'hpsToWaistBack', 'shoulderToWrist', 'inseam']
const OTRAS = Object.keys(MEDIDAS).filter((k) => !PRINCIPALES.includes(k)).sort((a, b) => (MEDIDAS[a] ?? a).localeCompare(MEDIDAS[b] ?? b, 'es'))
/** Columnas de la tabla de tallas de la marca. */
const COLUMNAS = ['chest', 'waist', 'seat', 'hpsToWaistBack', 'inseam']

const hoy = () => new Date().toLocaleDateString('sv') // AAAA-MM-DD en hora local
const fecha = (iso?: string) => (iso ? new Date(`${iso}T12:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const aCm = (mm?: number) => (mm === undefined ? '' : String(mm / 10).replace('.', ','))
/** cm escritos → mm; vacío = sin medida; fuera de 1–300 cm = inválido. */
function aMm(cm: Record<string, string>): Record<string, number> | undefined {
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(cm)) {
    if (!v.trim()) continue
    const n = Number(v.replace(',', '.'))
    if (!(n >= 1 && n <= 300)) return undefined
    out[k] = Math.round(n * 10)
  }
  return out
}
const enCm = (mm: Record<string, number>) => Object.fromEntries(Object.entries(mm).map(([k, v]) => [k, aCm(v)]))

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
      <TablaMarca />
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
  const campo = (k: string, n?: number) => (
    <label key={k} className="campo">
      <span>
        {n !== undefined && <span className="guia-n" aria-hidden="true">{n}</span>}
        {MEDIDAS[k]} <span className="medida">cm</span>
      </span>
      <input inputMode="decimal" value={cm[k] ?? ''} onChange={(e) => setCm({ ...cm, [k]: e.target.value })} />
    </label>
  )

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    const medidas = aMm(cm)
    if (!medidas || !nombre.trim()) return setEstado('invalida')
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
        <div className="rejilla-campos">
          <label className="campo">
            <span>{t('clientas.nombre')}</span>
            <input value={nombre} maxLength={80} required onChange={(e) => setNombre(e.target.value)} />
          </label>
          <label className="campo">
            <span>{t('clientas.notas')}</span>
            <input value={notas} maxLength={500} placeholder={t('clientas.notasAyuda')} onChange={(e) => setNotas(e.target.value)} />
          </label>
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
          <button className="btn-etiqueta" disabled={estado === 'guardando'}>{estado === 'guardando' ? t('clientas.guardando') : t('clientas.guardar')}</button>
          {clienta && Object.keys(ultimas(clienta)).length > 0 && (
            <button type="button" className="btn-texto" onClick={moldePara}>{t('clientas.hacerMolde', { nombre: clienta.nombre })}</button>
          )}
          {clienta && <button type="button" className="btn-texto" data-variante="peligro" onClick={() => void borrar()}>{t('clientas.borrar')}</button>}
        </div>
        <p role="status" className="nota">{estado === 'guardada' ? t('clientas.guardada') : ''}</p>
        {(estado === 'invalida' || estado === 'error') && <p className="aviso" data-tipo="error" role="alert">{t(`clientas.${estado}`)}</p>}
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

/** Tabla de tallas de la marca: reemplaza en el molde las tallas estándar de su línea. */
function TablaMarca() {
  const { t } = useTranslation()
  const [marca, setMarca] = useState<(Partial<Marca> & { nombre: string }) | null>()
  const [linea, setLinea] = useState<TablaTallas['linea']>('dama')
  const [filas, setFilas] = useState<{ nombre: string; cm: Record<string, string> }[]>([])
  const [nombreMarca, setNombreMarca] = useState('')
  const [estado, setEstado] = useState<'' | 'guardando' | 'guardada' | 'invalida' | 'error'>('')
  useEffect(() => {
    api.marca().then(
      ({ brand }) => {
        setMarca(brand)
        if (brand?.tablaTallas) {
          setLinea(brand.tablaTallas.linea)
          setFilas(brand.tablaTallas.tallas.map((x) => ({ nombre: x.nombre, cm: enCm(Object.fromEntries(Object.entries(x.medidas).filter((e): e is [string, number] => typeof e[1] === 'number'))) })))
        }
      },
      () => setMarca(null),
    )
  }, [])
  const estandar = () =>
    setFilas(TALLAS.filter((x) => x.grupo === linea).map((x) => ({ nombre: x.letra, cm: Object.fromEntries(COLUMNAS.map((k) => [k, aCm(x.medidas[k] === undefined ? undefined : Math.round(x.medidas[k] / 10) * 10)])) })))
  const cambiar = (i: number, f: { nombre: string; cm: Record<string, string> }) => setFilas(filas.map((x, j) => (j === i ? f : x)))

  const guardar = async (quitar = false) => {
    const tallas = filas.filter((f) => f.nombre.trim()).map((f) => ({ nombre: f.nombre.trim(), medidas: aMm(f.cm) }))
    if (tallas.some((x) => !x.medidas)) return setEstado('invalida')
    const base: Partial<Marca> = { ...(marca ?? { nombre: nombreMarca }) }
    delete base.tablaTallas
    const r = esquemaMarca.safeParse({ ...base, ...(!quitar && tallas.length > 0 && { tablaTallas: { linea, tallas } }) })
    if (!r.success) return setEstado('invalida')
    setEstado('guardando')
    try {
      const { brand } = await api.guardarMarca(r.data)
      setMarca(brand)
      if (quitar) setFilas([])
      await recargarTaller()
      setEstado('guardada')
    } catch {
      setEstado('error')
    }
  }

  return (
    <section className="tabla-marca" aria-labelledby="h-tabla-marca">
      <h2 id="h-tabla-marca">{t('clientas.tablaTitulo')}</h2>
      <p className="nota">{t('clientas.tablaAyuda')}</p>
      {marca === undefined ? (
        <p role="status">{t('clientas.cargando')}</p>
      ) : (
        <>
          {!marca && (
            <label className="campo">
              <span>{t('clientas.nombreMarca')}</span>
              <input value={nombreMarca} maxLength={60} onChange={(e) => setNombreMarca(e.target.value)} />
            </label>
          )}
          <fieldset className="segmentado">
            <legend className="visualmente-oculto">{t('molde.linea')}</legend>
            {(['dama', 'caballero'] as const).map((g) => (
              <label key={g}>
                <input type="radio" name="linea-marca" checked={linea === g} onChange={() => setLinea(g)} />
                <span>{t(`molde.${g}`)}</span>
              </label>
            ))}
          </fieldset>
          {filas.length === 0 ? (
            <p className="nota">{t('clientas.tablaVacia')}</p>
          ) : (
            <div className="tabla-marca-scroll" tabIndex={0} role="region" aria-labelledby="h-tabla-marca">
              <table className="tabla" data-densidad="densa">
                <thead>
                  <tr>
                    <th scope="col">{t('clientas.talla')}</th>
                    {COLUMNAS.map((k) => <th scope="col" key={k}>{MEDIDAS[k]} <span className="medida">cm</span></th>)}
                    <th scope="col"><span className="visualmente-oculto">{t('clientas.quitarTalla')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((f, i) => (
                    <tr key={i}>
                      <td><input aria-label={t('clientas.nombreTalla', { n: i + 1 })} value={f.nombre} maxLength={12} onChange={(e) => cambiar(i, { ...f, nombre: e.target.value })} /></td>
                      {COLUMNAS.map((k) => (
                        <td key={k}>
                          <input inputMode="decimal" aria-label={`${MEDIDAS[k]} (${f.nombre || i + 1})`} value={f.cm[k] ?? ''} onChange={(e) => cambiar(i, { ...f, cm: { ...f.cm, [k]: e.target.value } })} />
                        </td>
                      ))}
                      <td><button type="button" className="btn-icono" data-variante="quitar" aria-label={t('clientas.quitarTallaN', { nombre: f.nombre || i + 1 })} onClick={() => setFilas(filas.filter((_, j) => j !== i))}>×</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="acciones">
            <button type="button" className="btn-texto" disabled={filas.length >= 12} onClick={() => setFilas([...filas, { nombre: '', cm: {} }])}>{t('clientas.agregarTalla')}</button>
            {filas.length === 0 && <button type="button" className="btn-texto" onClick={estandar}>{t('clientas.empezarEstandar')}</button>}
            <button type="button" className="btn-etiqueta" disabled={estado === 'guardando' || (!marca && !nombreMarca.trim())} onClick={() => void guardar()}>{t('clientas.guardarTabla')}</button>
            {marca?.tablaTallas && <button type="button" className="btn-texto" data-variante="peligro" onClick={() => void guardar(true)}>{t('clientas.quitarTabla')}</button>}
          </div>
          <p role="status" className="nota">{estado === 'guardada' ? t('clientas.tablaGuardada') : ''}</p>
          {(estado === 'invalida' || estado === 'error') && <p className="aviso" data-tipo="error" role="alert">{t(`clientas.${estado}`)}</p>}
        </>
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
