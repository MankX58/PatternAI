// Plantilla de ficha del tipo de prenda (2g): puntos de medida, especificaciones, operaciones, avíos y consumo base.
// Solo lectura: la 2h la usa para llenar la ficha. Los datos están en catalog/plantillas/ y los revisa la modista.
import { useTranslation } from 'react-i18next'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import { plantillaDe } from '../catalog/plantillas.ts'

export default function PlantillaTipo({ tipo }: { tipo: string }) {
  const { t } = useTranslation()
  const p = plantillaDe(tipo)
  return (
    <section className="plantilla-tipo" aria-labelledby="titulo-plantilla">
      <h2 id="titulo-plantilla">{t('plantilla.titulo', { nombre: p.nombre })}</h2>
      <p className="nota">
        {t(p.revisado ? 'plantilla.revisada' : 'plantilla.porRevisar')} {!p.revisado && <a className="btn-texto" href="#/revision">{t('plantilla.irRevision')}</a>}
      </p>

      <details className="grupo-molde" open>
        <summary>{t('plantilla.specs')}</summary>
        <dl className="plantilla-specs">
          {p.specs.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{s.text}</dd>
            </div>
          ))}
        </dl>
      </details>

      <Tablas d={p} talla="M" consumoNota={t('plantilla.consumoNota')} />
    </section>
  )
}

type Datos = Partial<Pick<FichaDoc, 'puntosMedida' | 'operaciones' | 'avios' | 'consumo' | 'corte'>>

/** Tablas de una plantilla o de una ficha: lista de corte, consumo, puntos de medida, operaciones y avíos (las que haya). */
export function Tablas({ d, talla, consumoNota }: { d: Datos; talla: string; consumoNota?: string }) {
  const { t } = useTranslation()
  const num = (n: number) => n.toLocaleString('es-CO')
  return (
    <>
      {d.corte && (
        <details className="grupo-molde" open>
          <summary>{t('plantilla.corte')}</summary>
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">{t('pasos.pieza')}</th>
                <th scope="col">{t('pasos.cantidad')}</th>
                <th scope="col">{t('pasos.tela')}</th>
                <th scope="col">{t('pasos.como')}</th>
              </tr>
            </thead>
            <tbody>
              {d.corte.map((c, i) => (
                <tr key={i}>
                  <th scope="row">{c.pieza}</th>
                  <td className="medida">{c.cantidad}</td>
                  <td>{c.material}</td>
                  <td>{c.como}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {d.puntosMedida && (
        <details className="grupo-molde">
          <summary>{t('plantilla.puntos', { count: d.puntosMedida.length })}</summary>
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">{t('plantilla.codigo')}</th>
                <th scope="col">{t('plantilla.punto')}</th>
                <th scope="col">{t('plantilla.tolerancia')}</th>
              </tr>
            </thead>
            <tbody>
              {d.puntosMedida.map((m) => (
                <tr key={m.codigo}>
                  <td className="medida">{m.codigo}</td>
                  <th scope="row">
                    {m.nombre}
                    <span className="nota plantilla-como">{m.comoMedir}</span>
                  </th>
                  <td className="medida">± {num(m.tolerancia)} cm</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {d.operaciones && (
        <details className="grupo-molde">
          <summary>{t('plantilla.operaciones', { count: d.operaciones.length })}</summary>
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">{t('plantilla.operacion')}</th>
                <th scope="col">{t('plantilla.maquina')}</th>
              </tr>
            </thead>
            <tbody>
              {d.operaciones.map((o, i) => (
                <tr key={i}>
                  <td className="medida">{i + 1}</td>
                  <th scope="row">{o.operacion}</th>
                  <td>{t(`plantilla.maquinas.${o.maquina}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {d.avios && (
        <details className="grupo-molde">
          <summary>{t('plantilla.avios', { count: d.avios.length })}</summary>
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">{t('plantilla.avio')}</th>
                <th scope="col">{t('plantilla.cantidad')}</th>
              </tr>
            </thead>
            <tbody>
              {d.avios.map((a) => (
                <tr key={a.nombre}>
                  <th scope="row">
                    {a.nombre}
                    {a.nota && <span className="nota plantilla-como">{a.nota}</span>}
                  </th>
                  <td className="medida">{a.cantidad === null ? t('plantilla.segunMolde') : `${num(a.cantidad)} ${t(`plantilla.unidades.${a.unidad}`)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {d.consumo && (
        <details className="grupo-molde">
          <summary>{t('plantilla.consumo')}</summary>
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">{t('plantilla.material')}</th>
                <th scope="col">{t('plantilla.ancho')}</th>
                <th scope="col">{t('plantilla.metros', { talla })}</th>
              </tr>
            </thead>
            <tbody>
              {d.consumo.map((c) => (
                <tr key={c.material}>
                  <th scope="row">
                    {c.material}
                    {c.nota && <span className="nota plantilla-como">{c.nota}</span>}
                  </th>
                  <td className="medida">{num(c.anchoCm)} cm</td>
                  <td className="medida">{num(c.metros)} m</td>
                </tr>
              ))}
            </tbody>
          </table>
          {consumoNota && <p className="nota">{consumoNota}</p>}
        </details>
      )}
    </>
  )
}
