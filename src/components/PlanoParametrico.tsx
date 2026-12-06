// Plano que cambia con las opciones del preset (frente y espalda con números) y su leyenda; aparte, las opciones
// como tarjetas con el dibujo de cada valor. Las opciones viven en la página: el molde y la ficha usan las mismas.
import { useMemo, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { clavesDe, type Callout, type Opciones, type Plano } from '../planos/index.ts'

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

/** Opciones del plano como tarjetas con el dibujo de cada valor. */
/** `cambiar` recibe solo la opción que cambió (se suma al estado más reciente: dos toques seguidos no se pisan). */
export function OpcionesPlano({ plano, o, cambiar }: { plano: Plano; o: Opciones; cambiar: (cambio: Opciones) => void }) {
  const { t } = useTranslation()
  const dibujos = useMemo(() => new Map(Object.entries(plano.opciones).flatMap(([k, vs]) => vs.map((v) => [`${k}:${v}`, plano.miniatura(o, k, v)] as const))), [plano, o])
  return (
    <div className="opciones-plano" role="group" aria-label={t('plano.opciones')}>
      {clavesDe(plano, o).map((k) => (
        <fieldset className="opcion-dibujos" key={k}>
          <legend>{t(`plano.${plano.clave}.${k}.titulo`)}</legend>
          {(plano.opciones[k] ?? []).map((v) => (
            <label key={v}>
              <input type="radio" name={`plano-${k}`} value={v} checked={o[k] === v} onChange={() => cambiar({ [k]: v })} />
              <img src={dibujos.get(`${k}:${v}`)} alt="" />
              <span>{t(`plano.${plano.clave}.${k}.${v}`)}</span>
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  )
}
