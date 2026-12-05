import { useTranslation } from 'react-i18next'
import presetsJson from '../catalog/presets.json'
import type { Preset } from '../catalog/buscar.ts'
import { MEDIDAS } from '../../catalog/es.ts'
import PlanoParametrico from '../components/PlanoParametrico.tsx'

const presets = presetsJson as Preset[]

export default function PresetDetalle({ slug }: { slug: string }) {
  const { t } = useTranslation()
  const p = presets.find((x) => x.slug === slug)
  if (!p) return <p className="aviso" data-tipo="error" role="alert">{t('catalogo.noEncontrado')}</p>

  const lista = (ms: string[]) => (
    <ul className="lista-medidas">
      {ms.map((m) => <li key={m}>{MEDIDAS[m] ?? m}</li>)}
    </ul>
  )

  return (
    <article className="preset-detalle">
      <a className="btn-texto volver" href="#/">{t('catalogo.volver')}</a>
      <h1>{p.nombre}</h1>
      <p className="preset-tipo">
        {t('catalogo.resumen', {
          tipo: t(`catalogo.tipo.${p.tipo}`),
          publico: t(`catalogo.publico.${p.publico}`).toLowerCase(),
          tela: t(`catalogo.tela.${p.tela}`).toLowerCase(),
          dificultad: t('catalogo.dificultad', { n: p.dificultad }),
        })}
      </p>
      <div className="dos-columnas">
        {p.parametrico ? (
          <PlanoParametrico nombre={p.nombre} />
        ) : (
          <div>
            {p.plano && (
              <figure>
                <img className="lamina grande" src={`/catalog/planos/${p.slug}.svg`} alt={t('catalogo.planoAlt', { nombre: p.nombre })} />
                <figcaption className="nota">{t('catalogo.plano')}</figcaption>
              </figure>
            )}
            <figure>
              <img className="lamina grande" src={`/catalog/${p.slug}.svg`} alt={t('catalogo.piezasAlt', { nombre: p.nombre })} />
              <figcaption className="nota">{t('catalogo.piezas')}</figcaption>
            </figure>
          </div>
        )}
        <div>
          <p>{p.descripcion}</p>
          {p.parametrico ? (
            <p>{t('catalogo.sinPatron')}</p>
          ) : (
            <>
              <p>{t('catalogo.opciones', { count: p.opciones })}</p>
              <h2>{t('catalogo.medidas')}</h2>
              {p.medidas.length ? lista(p.medidas) : <p>{t('catalogo.sinMedidas')}</p>}
              {p.medidasOpcionales.length > 0 && (
                <>
                  <h3>{t('catalogo.medidasOpcionales')}</h3>
                  {lista(p.medidasOpcionales)}
                </>
              )}
            </>
          )}
          <p className="atribucion">
            {p.attribution} <a href={p.source_url} target="_blank" rel="noopener noreferrer">{t(p.parametrico ? 'catalogo.fuentePropia' : 'catalogo.fuente')}</a>
          </p>
        </div>
      </div>
    </article>
  )
}
