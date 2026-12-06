// Plano que cambia con las opciones del preset, con sus especificaciones numeradas debajo.
// Las opciones viven en la página: la ficha que se crea desde aquí usa las mismas.
import { useTranslation } from 'react-i18next'
import { OPCIONES, type Callout, type OpcionesVestidoBano } from '../planos/vestido-bano.ts'

interface Props {
  nombre: string
  o: OpcionesVestidoBano
  setO: (o: OpcionesVestidoBano) => void
  svg: string
  callouts: Callout[]
}

export default function PlanoParametrico({ nombre, o, setO, svg, callouts }: Props) {
  const { t } = useTranslation()
  const claves = Object.keys(OPCIONES) as (keyof OpcionesVestidoBano)[]

  return (
    <section className="plano-parametrico" aria-labelledby="titulo-plano">
      <h2 id="titulo-plano">{t('plano.titulo')}</h2>
      <figure>
        <img className="lamina grande plano" src={`data:image/svg+xml,${encodeURIComponent(svg)}`} alt={t('catalogo.planoAlt', { nombre })} />
        <figcaption className="nota">{t('plano.nota')}</figcaption>
      </figure>
      <div className="opciones-plano" role="group" aria-label={t('plano.opciones')}>
        {claves.map((k) => (
          <label className="campo" key={k}>
            <span>{t(`plano.vestidoBano.${k}.titulo`)}</span>
            <select value={o[k]} onChange={(e) => setO({ ...o, [k]: e.target.value })}>
              {OPCIONES[k].map((v) => (
                <option key={v} value={v}>{t(`plano.vestidoBano.${k}.${v}`)}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <h3>{t('plano.especificaciones')}</h3>
      <ol className="especificaciones">
        {callouts.map((c) => (
          <li key={c.n}>
            <strong>{c.titulo}.</strong> {c.descripcion}
          </li>
        ))}
      </ol>
    </section>
  )
}
