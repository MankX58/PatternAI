// Plano que cambia con las opciones del preset (frente y espalda con números) y su leyenda; aparte, las opciones
// como tarjetas con el dibujo de cada valor. Las opciones viven en la página: el molde y la ficha usan las mismas.
import { useMemo, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { OPCIONES, miniaturaOpcion, type Callout, type OpcionesVestidoBano } from '../planos/vestido-bano.ts'

interface Props {
  nombre: string
  svg: string
  callouts: Callout[]
}

export default function PlanoParametrico({ nombre, svg, callouts }: Props) {
  const { t } = useTranslation()
  return (
    <section className="plano-parametrico" aria-labelledby="titulo-plano">
      <h2 id="titulo-plano" className="visualmente-oculto">{t('plano.titulo')}</h2>
      <figure className="plano-lamina">
        <img key={svg.length} className="plano" src={`data:image/svg+xml,${encodeURIComponent(svg)}`} alt={t('catalogo.planoAlt', { nombre })} />
        <figcaption className="nota">{t('plano.nota')}</figcaption>
      </figure>
      {/* En celular la leyenda se pliega, para que las opciones queden cerca del dibujo. */}
      <details className="leyenda-plano" open={window.matchMedia('(min-width: 960px)').matches}>
        <summary><h3>{t('plano.especificacionesN', { count: callouts.length })}</h3></summary>
      <ol className="especificaciones">
        {callouts.map((c) => (
          <li key={c.n} style={{ '--i': c.n } as CSSProperties}>
            <span className="especificacion-n" aria-hidden="true">{c.n}</span>
            <span><strong>{c.titulo}.</strong> {c.descripcion}</span>
          </li>
        ))}
      </ol>
      </details>
    </section>
  )
}

const CLAVES = Object.keys(OPCIONES) as (keyof OpcionesVestidoBano)[]

/** Opciones del vestido de baño como tarjetas con el dibujo de cada valor. */
export function OpcionesPlano({ o, setO }: { o: OpcionesVestidoBano; setO: (o: OpcionesVestidoBano) => void }) {
  const { t } = useTranslation()
  const dibujos = useMemo(() => new Map(CLAVES.flatMap((k) => OPCIONES[k].map((v) => [`${k}:${v}`, miniaturaOpcion(o, k, v)] as const))), [o])
  return (
    <div className="opciones-plano" role="group" aria-label={t('plano.opciones')}>
      {CLAVES.map((k) => (
        <fieldset className="opcion-dibujos" key={k}>
          <legend>{t(`plano.vestidoBano.${k}.titulo`)}</legend>
          {OPCIONES[k].map((v) => (
            <label key={v}>
              <input type="radio" name={`plano-${k}`} value={v} checked={o[k] === v} onChange={() => setO({ ...o, [k]: v })} />
              <img src={dibujos.get(`${k}:${v}`)} alt="" />
              <span>{t(`plano.vestidoBano.${k}.${v}`)}</span>
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  )
}
