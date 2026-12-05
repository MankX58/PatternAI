// Paso a paso de costura: lista de corte (sale del molde, para todos los diseños) y los pasos traducidos,
// que se marcan como hechos. Los diseños sin traducir enlazan a las instrucciones originales.
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Preset } from '../catalog/buscar.ts'
import type { Pasos } from '../catalog/pasos-tipos.ts'
import { cargarPasos, tienePasos } from '../catalog/pasos.ts'
import { TALLAS, tallaPorDefecto } from '../molde/tallas.ts'
import { useMolde } from '../molde/useMolde.ts'

/** Pasos hechos: se recuerdan en este navegador (no son datos personales). */
function useHechos(slug: string) {
  const clave = `confeccia:pasos:${slug}`
  const [hechos, setHechos] = useState<number[]>(() => {
    try {
      return (JSON.parse(localStorage.getItem(clave) ?? '[]') as unknown[]).filter((x): x is number => typeof x === 'number')
    } catch {
      return []
    }
  })
  const poner = (i: number, si: boolean) => {
    const nuevos = si ? [...new Set([...hechos, i])] : hechos.filter((x) => x !== i)
    setHechos(nuevos)
    localStorage.setItem(clave, JSON.stringify(nuevos))
  }
  return [hechos, poner] as const
}

export default function PasoAPaso({ preset }: { preset: Preset }) {
  const { t } = useTranslation()
  const [pasos, setPasos] = useState<Pasos>()
  useEffect(() => {
    let vigente = true
    void cargarPasos(preset.slug)?.then((p) => vigente && setPasos(p))
    return () => { vigente = false }
  }, [preset.slug])
  const [hechos, poner] = useHechos(preset.slug)

  // La lista de corte sale del molde con las opciones por defecto, en la talla M.
  const ajustes = useMemo(() => ({ measurements: TALLAS.find((x) => x.id === tallaPorDefecto(preset.publico))?.medidas ?? {}, options: {}, sa: 10 }), [preset.publico])
  const { resultado } = useMolde(preset.slug, ajustes)

  const numerados = (pasos?.secciones ?? []).map((s, i) => [s, i] as const).filter(([s]) => s.paso)
  const listos = numerados.filter(([, i]) => hechos.includes(i)).length

  const corte = (
    <section className="corte" aria-labelledby="titulo-corte">
      <h2 id="titulo-corte">{t('pasos.corte')}</h2>
      <p className="nota">{t('pasos.corteNota')}</p>
      {resultado ? (
        <table className="tabla">
          <thead>
            <tr><th scope="col">{t('pasos.pieza')}</th><th scope="col">{t('pasos.cantidad')}</th><th scope="col">{t('pasos.tela')}</th><th scope="col">{t('pasos.como')}</th></tr>
          </thead>
          <tbody>
            {resultado.corte.flatMap((c) =>
              c.materiales.map((m, j) => (
                <tr key={`${c.pieza}-${j}`}>
                  <th scope="row">{j === 0 ? c.pieza : ''}</th>
                  <td className="medida">{m.cantidad}</td>
                  <td>{m.material}</td>
                  <td>{[m.doblez && t('pasos.doblez'), m.espejo && t('pasos.espejo'), m.sesgo && t('pasos.sesgo'), !m.sesgo && c.hilo && t('pasos.hilo')].filter(Boolean).join(' · ')}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      ) : (
        <p role="status">{t('molde.dibujando')}</p>
      )}
    </section>
  )

  if (!tienePasos(preset.slug))
    return (
      <div className="paso-a-paso">
        {corte}
        <p className="aviso">
          {t('pasos.sinGuia')}{' '}
          <a href={`https://freesewing.org/docs/designs/${preset.slug}`} target="_blank" rel="noopener noreferrer">{t('pasos.verDiseno')}</a>
        </p>
      </div>
    )

  return (
    <div className="paso-a-paso">
      {corte}
      {!pasos ? (
        <p role="status">{t('pasos.cargando')}</p>
      ) : (
        <section aria-labelledby="titulo-pasos">
          <div className="pasos-cabecera">
            <h2 id="titulo-pasos">{t('pasos.titulo')}</h2>
            {numerados.length > 0 && (
              <p className="avance" role="status">
                <span className="avance-barra" aria-hidden="true"><span style={{ width: `${(listos / numerados.length) * 100}%` }} /></span>
                {t('pasos.avance', { listos, total: numerados.length })}
              </p>
            )}
          </div>
          <p className="aviso">
            {t(pasos.propio ? 'pasos.propioPorRevisar' : pasos.idioma === 'en' ? 'pasos.enIngles' : 'pasos.porRevisar')}
            {!pasos.propio && <>{' '}<a href={pasos.fuente} target="_blank" rel="noopener noreferrer">{t('pasos.fuente')}</a></>}
          </p>
          {/* El HTML lo genera scripts/pasos.ts desde archivos del repo: todo el texto va escapado. */}
          {pasos.intro && <div className="paso-texto" lang={pasos.idioma} dangerouslySetInnerHTML={{ __html: pasos.intro }} />}
          <ol className="pasos-costura" lang={pasos.idioma}>
            {pasos.secciones.map((s, i) => (
              <li key={i} className={s.paso ? 'paso-costura' : 'paso-seccion'} data-hecho={hechos.includes(i) || undefined}>
                {s.paso ? (
                  <h3>
                    <label className="paso-check">
                      <input type="checkbox" checked={hechos.includes(i)} onChange={(e) => poner(i, e.target.checked)} />
                      {s.titulo}
                    </label>
                  </h3>
                ) : s.nivel === 2 ? <h3>{s.titulo}</h3> : <h4>{s.titulo}</h4>}
                <div className="paso-texto" dangerouslySetInnerHTML={{ __html: s.html }} />
              </li>
            ))}
          </ol>
          {pasos.dudas.length > 0 && (
            <details className="grupo-molde">
              <summary>{t('pasos.dudas', { count: pasos.dudas.length })}</summary>
              <ul>{pasos.dudas.map((d, i) => <li key={i}>{d}</li>)}</ul>
            </details>
          )}
          <p className="atribucion">{t(pasos.propio ? 'pasos.atribucionPropia' : pasos.idioma === 'en' ? 'pasos.atribucionEn' : 'pasos.atribucion')}</p>
        </section>
      )}
    </div>
  )
}
