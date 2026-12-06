// Plantilla de ficha del tipo de prenda (2g): puntos de medida, especificaciones, operaciones, avíos y consumo base.
// Solo lectura: la 2h la usa para llenar la ficha. Los datos están en catalog/plantillas/ y los revisa la modista.
import { useTranslation } from 'react-i18next'
import type { Plantilla } from '../../shared/schemas/plantilla.ts'

const PLANTILLAS = Object.values(import.meta.glob<Plantilla>('../../catalog/plantillas/*.json', { eager: true, import: 'default' }))

/** La plantilla que declara este tipo en `tipos`; si ninguna, la genérica. */
const plantillaDe = (tipo: string) => PLANTILLAS.find((p) => p.tipos.includes(tipo)) ?? PLANTILLAS.find((p) => p.id === 'generica')

export default function PlantillaTipo({ tipo }: { tipo: string }) {
  const { t } = useTranslation()
  const p = plantillaDe(tipo)
  if (!p) return null
  const num = (n: number) => n.toLocaleString('es-CO')
  return (
    <section className="plantilla-tipo" aria-labelledby="titulo-plantilla">
      <h2 id="titulo-plantilla">{t('plantilla.titulo', { nombre: p.nombre })}</h2>
      <p className="nota">{t(p.revisado ? 'plantilla.revisada' : 'plantilla.porRevisar')}</p>

      <details className="grupo-molde" open>
        <summary>{t('plantilla.specs')}</summary>
        <dl className="plantilla-specs">
          {p.specs.map((s) => (
            <div key={s.label}><dt>{s.label}</dt><dd>{s.text}</dd></div>
          ))}
        </dl>
      </details>

      <details className="grupo-molde">
        <summary>{t('plantilla.puntos', { count: p.puntosMedida.length })}</summary>
        <table className="tabla">
          <thead><tr><th scope="col">{t('plantilla.codigo')}</th><th scope="col">{t('plantilla.punto')}</th><th scope="col">{t('plantilla.tolerancia')}</th></tr></thead>
          <tbody>
            {p.puntosMedida.map((m) => (
              <tr key={m.codigo}>
                <td className="medida">{m.codigo}</td>
                <th scope="row">{m.nombre}<span className="nota plantilla-como">{m.comoMedir}</span></th>
                <td className="medida">± {num(m.tolerancia)} cm</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      <details className="grupo-molde">
        <summary>{t('plantilla.operaciones', { count: p.operaciones.length })}</summary>
        <table className="tabla">
          <thead><tr><th scope="col">#</th><th scope="col">{t('plantilla.operacion')}</th><th scope="col">{t('plantilla.maquina')}</th></tr></thead>
          <tbody>
            {p.operaciones.map((o, i) => (
              <tr key={i}><td className="medida">{i + 1}</td><th scope="row">{o.operacion}</th><td>{t(`plantilla.maquinas.${o.maquina}`)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>

      <details className="grupo-molde">
        <summary>{t('plantilla.avios', { count: p.avios.length })}</summary>
        <table className="tabla">
          <thead><tr><th scope="col">{t('plantilla.avio')}</th><th scope="col">{t('plantilla.cantidad')}</th></tr></thead>
          <tbody>
            {p.avios.map((a) => (
              <tr key={a.nombre}>
                <th scope="row">{a.nombre}{a.nota && <span className="nota plantilla-como">{a.nota}</span>}</th>
                <td className="medida">{a.cantidad === null ? t('plantilla.segunMolde') : `${num(a.cantidad)} ${t(`plantilla.unidades.${a.unidad}`)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      <details className="grupo-molde">
        <summary>{t('plantilla.consumo')}</summary>
        <table className="tabla">
          <thead><tr><th scope="col">{t('plantilla.material')}</th><th scope="col">{t('plantilla.ancho')}</th><th scope="col">{t('plantilla.metros')}</th></tr></thead>
          <tbody>
            {p.consumo.map((c) => (
              <tr key={c.material}>
                <th scope="row">{c.material}{c.nota && <span className="nota plantilla-como">{c.nota}</span>}</th>
                <td className="medida">{num(c.anchoCm)} cm</td>
                <td className="medida">{num(c.metros)} m</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="nota">{t('plantilla.consumoNota')}</p>
      </details>
    </section>
  )
}
