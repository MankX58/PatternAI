import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { crearFichaEnBlanco } from '../ficha/crear.ts'
import { api, type FichaResumen } from '../lib/api.ts'

export default function Fichas() {
  const { t, i18n } = useTranslation()
  const [fichas, setFichas] = useState<FichaResumen[]>()
  const [error, setError] = useState(false)
  const [creando, setCreando] = useState(false)

  useEffect(() => {
    api.listar().then((r) => setFichas(r.sheets), () => setError(true))
  }, [])

  const nueva = async () => {
    setCreando(true)
    try {
      const f = await crearFichaEnBlanco()
      window.location.hash = `#/fichas/${f.id}`
    } catch {
      setError(true)
      setCreando(false)
    }
  }

  const fecha = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <>
      <div className="encabezado-pagina">
        <h1>{t('fichas.titulo')}</h1>
        <div className="acciones-fichas">
          <a className="btn-etiqueta" href="#/fichas/foto">{t('fichas.desdeFoto')}</a>
          <button className="btn-texto" onClick={() => void nueva()} disabled={creando}>{t('fichas.nueva')}</button>
        </div>
      </div>
      {error && <p className="aviso" data-tipo="error" role="alert">{t('error.red')}</p>}
      {!fichas && !error && <p role="status">{t('fichas.cargando')}</p>}
      {fichas?.length === 0 && (
        <div className="vacio">
          <p>{t('fichas.vacio')}</p>
          <div className="acciones-fichas">
            <a className="btn-etiqueta" href="#/">{t('fichas.irCatalogo')}</a>
            <a className="btn-texto" href="#/fichas/foto">{t('fichas.desdeFoto')}</a>
          </div>
        </div>
      )}
      {fichas && fichas.length > 0 && (
        <ul className="lista-fichas">
          {fichas.map((f) => (
            <li key={f.id}>
              <a className="pieza" href={`#/fichas/${f.id}`}>
                <strong className="ficha-numero">{f.meta.ficha || t('fichas.sinNumero')}</strong>
                <span className="ficha-desc">{f.meta.tipoPrenda || f.meta.descripcion || t('fichas.sinDescripcion')}</span>
                <small>{t('fichas.editada', { fecha: fecha(f.updatedAt) })}</small>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
