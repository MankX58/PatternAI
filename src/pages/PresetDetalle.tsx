// Detalle de un preset con dos pestañas: el molde para coser y la ficha (plano, especificaciones, medidas).
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import presetsJson from '../catalog/presets.json'
import { buscar, type Preset } from '../catalog/buscar.ts'
import { MEDIDAS } from '../../catalog/es.ts'
import PlanoParametrico, { OpcionesPlano } from '../components/PlanoParametrico.tsx'
import { leerBusqueda, marcarVisto } from '../catalog/memoria.ts'
import type { ValorOpcion } from '../molde/motor.ts'
import { detallesDe, opcionesDe, planoDe, type Opciones } from '../planos/index.ts'

const Molde = lazy(() => import('../components/Molde.tsx'))
const PasoAPaso = lazy(() => import('../components/PasoAPaso.tsx'))
const PlantillaTipo = lazy(() => import('../components/PlantillaTipo.tsx'))
const CrearFicha = lazy(() => import('../components/CrearFicha.tsx'))
const presets = presetsJson as Preset[]

export default function PresetDetalle({ slug, pestana }: { slug: string; pestana?: 'molde' | 'ficha' | 'pasos' }) {
  const { t } = useTranslation()
  const p = presets.find((x) => x.slug === slug)
  useEffect(() => marcarVisto(slug), [slug])
  // Crear ficha y la plantilla se piden después de pintar el plano: así sus módulos no retrasan el dibujo (LCP).
  const [pintado, setPintado] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setPintado(true))
    return () => cancelAnimationFrame(id)
  }, [])
  // Opciones del molde: las comparten el molde, el plano paramétrico y la ficha que se crea, al pasar de una pestaña a otra.
  const [opciones, setOpciones] = useState<Record<string, ValorOpcion>>({})
  const pl = planoDe(slug)
  const o = useMemo(() => (pl ? opcionesDe(pl, opciones) : {}), [pl, opciones])
  const cambiar = (n: Opciones) => setOpciones((prev) => ({ ...prev, ...n }))
  const plano = useMemo(() => pl?.dibujar(o), [pl, o])
  const opcionesFicha = useMemo(() => (pl ? { ...opciones, ...o } : opciones), [pl, opciones, o])
  if (!p) return <p className="aviso" data-tipo="error" role="alert">{t('catalogo.noEncontrado')}</p>
  const tieneMolde = p.molde
  const activa = pestana ?? (tieneMolde ? 'molde' : 'ficha')

  const lista = (ms: string[]) => (
    <ul className="lista-medidas">
      {ms.map((m) => <li key={m}>{MEDIDAS[m] ?? m}</li>)}
    </ul>
  )

  return (
    <article className="preset-detalle">
      <VolverCatalogo />
      <h1 data-titulo={`${p.nombre}: ${t(activa === 'molde' ? 'catalogo.pestanaMolde' : activa === 'pasos' ? 'catalogo.pestanaPasos' : 'catalogo.pestanaFicha')}`}>{p.nombre}</h1>
      <p className="preset-tipo">
        {t('catalogo.resumen', {
          tipo: t(`catalogo.tipo.${p.tipo}`),
          publico: t(`catalogo.publico.${p.publico}`).toLowerCase(),
          tela: t(`catalogo.tela.${p.tela}`).toLowerCase(),
          dificultad: t('catalogo.dificultad', { n: p.dificultad }),
        })}
      </p>
      <p className="atribucion">
        {p.attribution} <a href={p.source_url} target="_blank" rel="noopener noreferrer">{t(p.parametrico ? 'catalogo.fuentePropia' : 'catalogo.fuente')}</a>
      </p>

      <nav className="pestanas" aria-label={t('catalogo.secciones')}>
        <a href={`#/catalogo/${p.slug}/molde`} aria-current={activa === 'molde' ? 'page' : undefined}>{t('catalogo.pestanaMolde')}</a>
        {tieneMolde && <a href={`#/catalogo/${p.slug}/pasos`} aria-current={activa === 'pasos' ? 'page' : undefined}>{t('catalogo.pestanaPasos')}</a>}
        <a href={`#/catalogo/${p.slug}/ficha`} aria-current={activa === 'ficha' ? 'page' : undefined}>{t('catalogo.pestanaFicha')}</a>
      </nav>

      {activa === 'pasos' && tieneMolde ? (
        <Suspense fallback={<p role="status">{t('pasos.cargando')}</p>}>
          <PasoAPaso preset={p} />
        </Suspense>
      ) : activa === 'molde' ? (
        tieneMolde ? (
          <Suspense fallback={<p role="status">{t('molde.dibujando')}</p>}>
            <Molde preset={p} inicial={{ opciones }} alCambiar={setOpciones} />
          </Suspense>
        ) : (
          <p className="aviso">{t('catalogo.sinPatron')}</p>
        )
      ) : (
        <>
          {/* Mesa de la ficha: el dibujo a la izquierda; lo que se elige y el botón, a la derecha y siempre a mano. */}
          <div className="mesa-ficha">
            <div className="mesa-ficha-dibujo">
              {plano ? (
                <PlanoParametrico nombre={p.nombre} svg={plano.svg} callouts={plano.callouts} />
              ) : (
                <div className="laminas-ficha">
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
            </div>
            <aside className="mesa-ficha-panel" aria-labelledby="h-configurar">
              <h2 id="h-configurar">{t('catalogo.configurar')}</h2>
              <p className="nota">{p.descripcion}</p>
              {pl && <OpcionesPlano plano={pl} o={o} cambiar={cambiar} />}
              {pintado && <Suspense fallback={null}>
                {pl && plano ? (
                  <CrearFicha preset={p} opciones={opcionesFicha} callouts={plano.callouts} croquis={pl.croquis(plano.callouts)} planoSvg={pl.dibujar(o, { marcas: false }).svg} detalles={detallesDe(pl, o, t)} />
                ) : (
                  <CrearFicha preset={p} opciones={opcionesFicha} />
                )}
              </Suspense>}
            </aside>
          </div>

          <section className="ficha-trae" aria-labelledby="h-trae">
            <h2 id="h-trae">{t('catalogo.queTrae')}</h2>
            <div className="ficha-trae-rejilla">
              <div className="medidas-pide">
                {!p.molde ? (
                  <p>{t('catalogo.sinPatron')}</p>
                ) : (
                  <>
                    <h3>{t('catalogo.medidas')}</h3>
                    {p.medidas.length ? lista(p.medidas) : <p>{t('catalogo.sinMedidas')}</p>}
                    {p.medidasOpcionales.length > 0 && (
                      <>
                        <h3>{t('catalogo.medidasOpcionales')}</h3>
                        {lista(p.medidasOpcionales)}
                      </>
                    )}
                    <p className="nota">{t('catalogo.opciones', { count: p.opciones })}</p>
                  </>
                )}
              </div>
              {pintado && <Suspense fallback={null}>
                <PlantillaTipo tipo={p.tipo} />
              </Suspense>}
            </div>
          </section>
        </>
      )}
    </article>
  )
}

/** Vuelve al catálogo tal como quedó: dice a qué búsqueda vuelve y la flecha se adelanta al pasar el puntero. */
function VolverCatalogo() {
  const { t } = useTranslation()
  // Una búsqueda vieja sin resultados no se nombra (UI_AUDIT D-02): el botón dice solo "Volver al catálogo".
  const f = leerBusqueda()
  const q = f.q.trim() && buscar(presets, f, (k) => t(`catalogo.tipo.${k}`)).resultados.length > 0 ? f.q.trim() : ''
  return (
    <a className="volver-catalogo" href="#/">
      <svg className="volver-flecha" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19 12H5m6-7-7 7 7 7" />
      </svg>
      <span>{t('catalogo.volver')}</span>
      {q && <span className="volver-busqueda">{t('catalogo.volverBusqueda', { q })}</span>}
    </a>
  )
}
