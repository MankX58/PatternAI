import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import type { Marca } from '../../shared/schemas/marca.ts'
import { normalizar } from '../catalog/buscar.ts'
import { colorCss } from '../ficha/colorCss.ts'
import { crearFichaEnBlanco } from '../ficha/crear.ts'
import { ApiError, api, type FichaResumen } from '../lib/api.ts'
import { bienvenidaVista, verBienvenida } from '../lib/bienvenida.ts'

/** Sin dibujo: las letras del número ("VB" de VB-001) o las iniciales de la prenda. */
const prefijo = (numero: string, tipo: string) =>
  numero.match(/^[A-Za-z]{1,3}/)?.[0].toUpperCase() ?? tipo.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')

export default function Fichas() {
  const { t, i18n } = useTranslation()
  const [lista, setFichas] = useState<FichaResumen[]>()
  // Sin red o el servidor que falla: se dice cuál y se ofrece reintentar (UI_AUDIT F-02).
  const [error, setError] = useState<'red' | 'servidor'>()
  const [creando, setCreando] = useState(false)
  const [marca, setMarca] = useState<Partial<Marca> | null>()
  const [invitar, setInvitar] = useState(() => !bienvenidaVista())
  // La lista se muestra cuando también llegó la marca: si no, la invitación al taller aparece encima y la empuja (CLS).
  const [marcaLista, setMarcaLista] = useState(false)
  const fichas = marcaLista ? lista : undefined
  const fallo = (e: unknown) => setError(e instanceof ApiError ? 'servidor' : 'red')

  const pedir = useCallback(() => {
    api.listar().then((r) => setFichas(r.sheets), fallo)
    api.marca().then((r) => setMarca(r.brand), () => setMarca(undefined)).finally(() => setMarcaLista(true))
  }, [])
  useEffect(pedir, [pedir])
  const reintentar = () => {
    setError(undefined)
    pedir()
  }

  const nueva = async () => {
    setCreando(true)
    try {
      const f = await crearFichaEnBlanco()
      window.location.hash = `#/fichas/${f.id}`
    } catch (e) {
      fallo(e)
      setCreando(false)
    }
  }
  // Lo que falta del taller se pide aquí, no en mitad de otra tarea (UI_AUDIT U-01).
  const faltan = marca === undefined ? [] : [!marca?.nombre && 'marca', !marca?.costos && 'tarifas'].filter((x): x is string => Boolean(x))

  const fecha = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })
  // Buscar por número, prenda, patrón, colección, marca o descripción (sin tildes ni mayúsculas).
  const [q, setQ] = useState('')
  const visibles = fichas?.filter((f) => {
    const n = normalizar(q.trim())
    return !n || normalizar([f.meta.ficha, f.meta.tipoPrenda, f.patron, f.meta.coleccion, f.meta.marca, f.meta.descripcion].join(' ')).includes(n)
  })

  return (
    <>
      <div className="encabezado-pagina">
        <h1>{t('fichas.titulo')}</h1>
        {/* Con fichas, "Nueva ficha" es el único botón principal; sin fichas, el camino lo da el estado vacío (F-01). */}
        {Boolean(fichas?.length) && (
          <div className="acciones-fichas">
            <button className="btn-etiqueta" onClick={() => void nueva()} disabled={creando}>{t('fichas.nueva')}</button>
            <a className="btn-texto" href="#/fichas/foto">{t('fichas.desdeFoto')}</a>
          </div>
        )}
      </div>
      {faltan.length > 0 && (invitar && !marca ? (
        <section className="aviso taller-invita" aria-labelledby="h-invita">
          <h2 id="h-invita">{t('fichas.invitaTitulo')}</h2>
          <p>{t('fichas.invitaTexto')}</p>
          <div className="acciones">
            <a className="btn-texto" href="#/bienvenida">{t('fichas.invitaEmpezar')}</a>
            <button type="button" className="btn-texto" onClick={() => { verBienvenida(); setInvitar(false) }}>{t('fichas.invitaAhoraNo')}</button>
          </div>
        </section>
      ) : (
        <p className="nota taller-falta">
          {t('fichas.faltaTaller', { lista: faltan.map((x) => t(`fichas.falta.${x}`)).join(t('fichas.y')) })}{' '}
          <a href="#/mi-taller">{t('fichas.completarTaller')}</a>
        </p>
      ))}
      {error && (
        <div className="aviso" data-tipo="error" role="alert">
          <p>{t(`fichas.error.${error}`)}</p>
          <button type="button" className="btn-texto" onClick={reintentar}>{t('fichas.reintentar')}</button>
        </div>
      )}
      {!fichas && !error && (
        <>
          <p role="status">{t('fichas.cargando')}</p>
          <ul className="lista-fichas esqueleto" aria-hidden="true">
            {[0, 1, 2].map((i) => <li key={i}><span className="ficha-tarjeta"><span className="ficha-lamina" /></span></li>)}
          </ul>
        </>
      )}
      {fichas?.length === 0 && (
        <div className="vacio">
          <p>{t('fichas.vacio')}</p>
          <div className="acciones-fichas">
            <a className="btn-etiqueta" href="#/">{t('fichas.irCatalogo')}</a>
            <a className="btn-texto" href="#/fichas/foto">{t('fichas.desdeFotoCorto')}</a>
            <button type="button" className="btn-texto" onClick={() => void nueva()} disabled={creando}>{t('fichas.enBlanco')}</button>
          </div>
        </div>
      )}
      {fichas && fichas.length > 6 && (
        <label className="buscar buscar-fichas">
          <span className="visualmente-oculto">{t('fichas.buscar')}</span>
          <svg className="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Zm5.3-2.2L21 21" /></svg>
          <input type="search" value={q} placeholder={t('fichas.buscarAyuda')} onChange={(e) => setQ(e.target.value)} />
        </label>
      )}
      {q.trim() && visibles?.length === 0 && <p className="aviso">{t('fichas.sinResultados')}</p>}
      {visibles && visibles.length > 0 && (
        <ul className="lista-fichas">
          {visibles.map((f, i) => {
            const titulo = f.patron || f.meta.tipoPrenda || f.meta.descripcion || t('fichas.sinDescripcion')
            const detalle = [f.patron ? f.meta.tipoPrenda : '', f.meta.coleccion && t('fichas.coleccion', { nombre: f.meta.coleccion })].filter(Boolean).join(', ')
            const tallas = f.tallas.map((x) => x.nombre.trim()).filter(Boolean)
            return (
              <li key={f.id} style={{ '--i': i } as CSSProperties}>
                <a className="ficha-tarjeta" href={`#/fichas/${f.id}`}>
                  <span className="ficha-lamina">
                    {f.imagen ? (
                      <img src={api.imagenUrl(f.id, f.imagen, f.rev)} alt="" loading="lazy" />
                    ) : (
                      <span className="ficha-sin-dibujo" aria-hidden="true">{prefijo(f.meta.ficha, f.meta.tipoPrenda)}</span>
                    )}
                    <span className="ficha-numero">{f.meta.ficha || t('fichas.sinNumero')}</span>
                  </span>
                  <strong className="ficha-titulo">{titulo}</strong>
                  {detalle && <span className="ficha-detalle">{detalle}</span>}
                  <span className="ficha-pie">
                    {f.colores.length > 0 && (
                      <span className="ficha-colores" role="img" aria-label={t('fichas.colores', { colores: f.colores.map((c) => c.color || c.codigo).join(', ') })}>
                        {f.colores.map((c, k) => {
                          const css = colorCss(c.color, c.codigo)
                          return <i key={k} title={c.color || c.codigo} data-sin-color={css ? undefined : true} style={css ? { background: css } : undefined} />
                        })}
                      </span>
                    )}
                    {tallas.length > 0 && <span className="ficha-tallas medida">{tallas.join(' ')}</span>}
                    <small className="ficha-fecha">{fecha(f.updatedAt)}</small>
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
