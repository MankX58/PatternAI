// Plano que cambia con las opciones del preset, con sus especificaciones numeradas debajo.
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { OPCIONES, POR_DEFECTO, planoVestidoBano, type OpcionesVestidoBano } from '../planos/vestido-bano.ts'

export default function PlanoParametrico({ nombre }: { nombre: string }) {
  const { t } = useTranslation()
  const [o, setO] = useState<OpcionesVestidoBano>(POR_DEFECTO)
  const { svg, callouts } = useMemo(() => planoVestidoBano(o), [o])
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
