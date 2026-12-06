// Mis datos (2i): qué guarda la app de la usuaria, descargarlo todo en un JSON o borrarlo todo (cuenta incluida).
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.ts'

export default function MisDatos() {
  const { t } = useTranslation()
  const [confirmacion, setConfirmacion] = useState('')
  const [estado, setEstado] = useState<'' | 'borrando' | 'error'>('')

  const borrar = async (e: FormEvent) => {
    e.preventDefault()
    setEstado('borrando')
    try {
      await api.borrarMisDatos()
      window.location.hash = '#/'
      window.location.reload() // la sesión ya no existe
    } catch {
      setEstado('error')
    }
  }

  return (
    <article className="mis-datos">
      <h1>{t('misDatos.titulo')}</h1>
      <p>{t('misDatos.intro')}</p>
      <ul>
        {(t('misDatos.que', { returnObjects: true }) as string[]).map((x) => <li key={x}>{x}</li>)}
      </ul>
      <p className="nota">{t('misDatos.gemini')}</p>

      <section aria-labelledby="h-descargar">
        <h2 id="h-descargar">{t('misDatos.descargarTitulo')}</h2>
        <p>{t('misDatos.descargarAyuda')}</p>
        <a className="btn-etiqueta" data-variante="kraft" href={api.misDatosUrl} download>{t('misDatos.descargar')}</a>
      </section>

      <section aria-labelledby="h-borrar" className="zona-peligro">
        <h2 id="h-borrar">{t('misDatos.borrarTitulo')}</h2>
        <p>{t('misDatos.borrarAyuda')}</p>
        <form onSubmit={(e) => void borrar(e)}>
          <label className="campo">
            <span>{t('misDatos.escribe')}</span>
            <input value={confirmacion} autoComplete="off" onChange={(e) => setConfirmacion(e.target.value)} />
          </label>
          <button className="btn-etiqueta" data-variante="peligro" disabled={confirmacion !== 'BORRAR' || estado === 'borrando'}>
            {estado === 'borrando' ? t('misDatos.borrando') : t('misDatos.borrar')}
          </button>
        </form>
        {estado === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('error.red')}</p>}
      </section>
    </article>
  )
}
