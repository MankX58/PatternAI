// Paso a paso de costura: lista de corte (sale del molde, para todos los diseños) y los pasos, uno abierto a la
// vez sobre un hilo que se va cosiendo. Se abre en el primer paso sin hacer y "Listo" lleva al siguiente.
// Los diseños sin guía enlazan al diseño original.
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
  const guardar = (nuevos: number[]) => {
    setHechos(nuevos)
    localStorage.setItem(clave, JSON.stringify(nuevos))
  }
  const poner = (i: number, si: boolean) => guardar(si ? [...new Set([...hechos, i])] : hechos.filter((x) => x !== i))
  return [hechos, poner, () => guardar([])] as const
}

/** "Paso 3: Cose los costados" → número 3 ("Paso 4a" → 4a) y título "Cose los costados" (en inglés, "Step 3: …"). */
function partirTitulo(titulo: string): { n?: string; texto: string } {
  const m = /^(?:Paso|Step)\s+(\d+[a-z]?)\s*[:.\-–]?\s*(.*)$/i.exec(titulo)
  return m ? { n: m[1], texto: m[2] || titulo } : { texto: titulo }
}

const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const Chevron = () => (
  <svg className="paso-chevron" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
)

export default function PasoAPaso({ preset }: { preset: Preset }) {
  const { t } = useTranslation()
  const [pasos, setPasos] = useState<Pasos>()
  useEffect(() => {
    let vigente = true
    void cargarPasos(preset.slug)?.then((p) => vigente && setPasos(p))
    return () => { vigente = false }
  }, [preset.slug])
  const [hechos, poner, reiniciar] = useHechos(preset.slug)
  // Paso abierto: sin elegir, el primero que falta; -1 = todos cerrados.
  const [elegido, setElegido] = useState<number>()

  // La lista de corte sale del molde con las opciones por defecto, en la talla M.
  const ajustes = useMemo(() => ({ measurements: TALLAS.find((x) => x.id === tallaPorDefecto(preset.publico))?.medidas ?? {}, options: {}, sa: 10 }), [preset.publico])
  const { resultado } = useMolde(preset.slug, ajustes)

  const secciones = pasos?.secciones ?? []
  const numerados = secciones.flatMap((s, i) => (s.paso ? [i] : []))
  const listos = numerados.filter((i) => hechos.includes(i)).length
  const terminado = numerados.length > 0 && listos === numerados.length
  const abierto = elegido ?? numerados.find((i) => !hechos.includes(i)) ?? -1

  const ir = (i: number) => {
    setElegido(i)
    // Se espera a que el paso anterior termine de cerrarse (0,35 s): si no, la posición todavía cambia.
    const quieto = sinMovimiento()
    setTimeout(() => document.getElementById(`paso-${i}`)?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' }), quieto ? 0 : 380)
  }
  const siguiente = (i: number) => {
    poner(i, true)
    const despues = numerados.find((j) => j > i && !hechos.includes(j))
    if (despues === undefined) setElegido(-1)
    else ir(despues)
  }

  const corte = (
    <details className="corte tarjeta-pasos" open>
      <summary>
        <h2>{t('pasos.corte')}</h2>
        <Chevron />
      </summary>
      <p className="nota">{t('pasos.corteNota')}</p>
      {resultado ? (
        <table className="tabla">
          <thead>
            <tr><th scope="col">{t('pasos.pieza')}</th><th scope="col">{t('pasos.cantidad')}</th><th scope="col">{t('pasos.tela')}</th><th scope="col">{t('pasos.como')}</th></tr>
          </thead>
          {/* Una pieza que se corta en varias telas es un grupo de filas con su nombre una vez (UI_AUDIT D-03). */}
          {resultado.corte.map((c, k) => (
            <tbody key={`${c.pieza}-${k}`}>
              {c.materiales.map((m, j) => (
                <tr key={j}>
                  {j === 0 && <th scope={c.materiales.length > 1 ? 'rowgroup' : 'row'} rowSpan={c.materiales.length}>{c.pieza}</th>}
                  <td className="medida">{m.cantidad}</td>
                  <td>{m.material}</td>
                  <td>{[m.doblez && t('pasos.doblez'), m.espejo && t('pasos.espejo'), m.sesgo && t('pasos.sesgo'), !m.sesgo && c.hilo && t('pasos.hilo')].filter(Boolean).join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      ) : (
        <p role="status">{t('molde.dibujando')}</p>
      )}
    </details>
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

  if (!pasos)
    return (
      <div className="paso-a-paso">
        {corte}
        <p role="status">{t('pasos.cargando')}</p>
      </div>
    )

  const anteriorDe = (i: number) => [...numerados].reverse().find((j) => j < i)

  return (
    <div className="paso-a-paso">
      {corte}
      <section className="pasos" aria-labelledby="titulo-pasos">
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
        {pasos.intro && (
          <details className="pasos-intro tarjeta-pasos">
            <summary>
              <span>{t('pasos.antes')}</span>
              <Chevron />
            </summary>
            <div className="paso-texto" lang={pasos.idioma} dangerouslySetInnerHTML={{ __html: pasos.intro }} />
          </details>
        )}

        <div className="pasos-layout">
          {numerados.length > 1 && (
            <nav className="pasos-indice" aria-label={t('pasos.indice')}>
              <ol>
                {numerados.map((i) => {
                  const { n, texto } = partirTitulo(secciones[i]?.titulo ?? '')
                  return (
                    <li key={i}>
                      <button type="button" onClick={() => ir(i)} aria-current={abierto === i ? 'step' : undefined} data-hecho={hechos.includes(i) || undefined} lang={pasos.idioma}>
                        <span className="indice-num" aria-hidden="true">{n}</span>
                        <span>{texto}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </nav>
          )}

          <ol className="pasos-costura" lang={pasos.idioma}>
            {secciones.map((s, i) => {
              // Títulos sin texto (p. ej. "Construcción") separan grupos de pasos.
              if (!s.paso && !s.html) return <li key={i} className="pasos-grupo"><h3>{s.titulo}</h3></li>
              const open = abierto === i
              const hecho = hechos.includes(i)
              const { n, texto } = partirTitulo(s.titulo)
              const ultimo = i === numerados[numerados.length - 1]
              const anterior = anteriorDe(i)
              return (
                <li key={i} id={`paso-${i}`} className={s.paso ? 'paso-costura' : 'paso-costura paso-nota'} data-abierto={open || undefined} data-hecho={hecho || undefined}>
                  <div className="paso-cabeza">
                    {s.paso ? (
                      <label className="paso-num" title={t('pasos.marcar', { titulo: s.titulo })}>
                        <input type="checkbox" checked={hecho} onChange={(e) => poner(i, e.target.checked)} aria-label={t('pasos.marcar', { titulo: s.titulo })} />
                        <span aria-hidden="true">{n ?? '•'}</span>
                      </label>
                    ) : (
                      <span className="paso-num" aria-hidden="true"><span>i</span></span>
                    )}
                    {/* El paso abierto se cierra al tocarlo de nuevo. */}
                    <h3>
                      <button type="button" aria-expanded={open} aria-controls={`cuerpo-${i}`} onClick={() => setElegido(open ? -1 : i)}>
                        <span>{texto}</span>
                        <Chevron />
                      </button>
                    </h3>
                  </div>
                  <div className="paso-cuerpo" id={`cuerpo-${i}`} inert={!open}>
                    <div>
                      <div className="paso-texto" dangerouslySetInnerHTML={{ __html: s.html }} />
                      {s.paso && (
                        <div className="paso-acciones" lang="es-CO">
                          {anterior !== undefined && (
                            <button type="button" className="btn-texto" onClick={() => ir(anterior)}>{t('pasos.anterior')}</button>
                          )}
                          <button type="button" className="btn-etiqueta" onClick={() => siguiente(i)}>
                            {t(ultimo ? 'pasos.terminar' : 'pasos.siguiente')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>

        {terminado && (
          <div className="pasos-fin" role="status">
            <p>{t('pasos.fin')}</p>
            <button type="button" className="btn-texto" onClick={() => { reiniciar(); setElegido(undefined) }}>{t('pasos.reiniciar')}</button>
          </div>
        )}
        {pasos.dudas.length > 0 && (
          <details className="grupo-molde">
            <summary>{t(pasos.propio ? 'pasos.dudasPropio' : 'pasos.dudas', { count: pasos.dudas.length })}</summary>
            <ul>{pasos.dudas.map((d, i) => <li key={i}>{d}</li>)}</ul>
          </details>
        )}
        <p className="atribucion">{t(pasos.propio ? 'pasos.atribucionPropia' : pasos.idioma === 'en' ? 'pasos.atribucionEn' : 'pasos.atribucion')}</p>
      </section>
    </div>
  )
}
