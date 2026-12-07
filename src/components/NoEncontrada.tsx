// Página o ficha que no existe (UI_AUDIT G-09, E-06): dice qué pasó y ofrece salida.
import { useTranslation } from 'react-i18next'

export default function NoEncontrada({ texto, principal = 'catalogo' }: { texto?: string; principal?: 'catalogo' | 'fichas' }) {
  const { t } = useTranslation()
  const catalogo = <a className={principal === 'catalogo' ? 'btn-etiqueta' : 'btn-texto'} href="#/">{t('noEncontrada.catalogo')}</a>
  const fichas = <a className={principal === 'fichas' ? 'btn-etiqueta' : 'btn-texto'} href="#/fichas">{t('noEncontrada.fichas')}</a>
  return (
    <section className="pide-sesion">
      <h1>{t('noEncontrada.titulo')}</h1>
      <p>{texto ?? t('noEncontrada.texto')}</p>
      <div className="acciones">{principal === 'catalogo' ? <>{catalogo}{fichas}</> : <>{fichas}{catalogo}</>}</div>
    </section>
  )
}
