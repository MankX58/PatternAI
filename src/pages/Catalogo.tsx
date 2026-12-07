// Catálogo de presets: búsqueda por texto y facetas, sin IA. Los datos vienen de `npm run catalog`.
import { useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import presetsJson from '../catalog/presets.json'
import { buscar, type Filtros, type Preset } from '../catalog/buscar.ts'
import { PUBLICOS } from '../../catalog/es.ts'
import { guardarBusqueda, leerBusqueda, leerVisto, olvidarVisto } from '../catalog/memoria.ts'
import { leerPara, olvidarPara } from '../clientas/taller.ts'

const presets = presetsJson as Preset[]
const TELAS = ['punto', 'plana'] as const
const ESCRITORIO = '(min-width: 960px)'

export default function Catalogo() {
  const { t } = useTranslation()
  // La búsqueda se recuerda en la pestaña: al volver de un patrón el catálogo queda como estaba.
  const [f, setFiltros] = useState<Filtros>(leerBusqueda)
  const setF = (n: Filtros) => { setFiltros(n); guardarBusqueda(n) }
  // El patrón del que se viene se resalta y se trae a la vista.
  const [visto] = useState(leerVisto)
  useEffect(() => {
    if (visto) document.getElementById(`preset-${visto}`)?.scrollIntoView({ block: 'center' })
    olvidarVisto()
  }, [visto])
  const [abiertos, setAbiertos] = useState(false)
  const [para, setPara] = useState(leerPara)
  const escritorio = useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia(ESCRITORIO)
      m.addEventListener('change', avisar)
      return () => m.removeEventListener('change', avisar)
    },
    () => window.matchMedia(ESCRITORIO).matches,
  )
  // Móvil: la pestaña del tipo elegido queda a la vista en su fila (solo se mueve la fila, no la página).
  const filaTipos = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const fila = filaTipos.current
    const elegido = fila?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!escritorio && fila && elegido) fila.scrollLeft = elegido.offsetLeft - fila.offsetLeft - 16
  }, [f.tipo, escritorio])
  const q = useDeferredValue(f.q)
  const tipoNombre = (k: string) => t(`catalogo.tipo.${k}`)
  const { resultados, facetas } = useMemo(() => buscar(presets, { ...f, q }, (k) => t(`catalogo.tipo.${k}`)), [f, q, t])
  const hayFacetas = Boolean(f.tipo || f.publico || f.tela || f.dificultadMax)
  const hayFiltros = hayFacetas || Boolean(f.q)
  const tipos = Object.keys(t('catalogo.tipo', { returnObjects: true }) as Record<string, string>)

  // Una opción de filtro: nombre y, a la derecha, cuántos patrones quedan. En escritorio es una fila de la lista lateral.
  const opcion = (clave: string | number, nombre: string, activa: boolean, alternar: () => void, n?: number) => (
    <button key={clave} type="button" className="filtro" aria-pressed={activa} onClick={alternar}>
      <span>{nombre}</span>
      {n !== undefined && <span className="medida">{n}</span>}
    </button>
  )
  const deFaceta = (k: 'publico' | 'tela', v: string) =>
    opcion(v, t(`catalogo.${k}.${v}`), f[k] === v, () => setF({ ...f, [k]: f[k] === v ? undefined : v }), facetas[k][v] ?? 0)

  // Tipos con patrones para la búsqueda actual, los más poblados primero (y el elegido aunque quede en 0).
  const tiposVisibles = tipos.filter((k) => facetas.tipo[k] || f.tipo === k).sort((a, b) => (facetas.tipo[b] ?? 0) - (facetas.tipo[a] ?? 0))
  const extras = [f.publico, f.tela, f.dificultadMax].filter(Boolean).length

  const filtros = (
    <div className="filtros" role="group" aria-label={t('catalogo.filtros')}>
      <fieldset>
        <legend>{t('catalogo.publicoTitulo')}</legend>
        <div className="segmentos">{PUBLICOS.map((v) => deFaceta('publico', v))}</div>
      </fieldset>
      <fieldset>
        <legend>{t('catalogo.telaTitulo')}</legend>
        <div className="segmentos">{TELAS.map((v) => deFaceta('tela', v))}</div>
      </fieldset>
      <fieldset>
        <legend>{t('catalogo.dificultadTitulo')}</legend>
        <div className="segmentos">{[2, 3].map((n) => opcion(n, t(`catalogo.nivel.${n}`), f.dificultadMax === n, () => setF({ ...f, dificultadMax: f.dificultadMax === n ? undefined : n })))}</div>
      </fieldset>
    </div>
  )

  return (
    <>
      <div className="catalogo-cabeza">
        <h1>{t('catalogo.titulo')}</h1>
        <p>{t('catalogo.intro')}</p>
        {para && (
          <p className="molde-para" role="status">
            <span>{t('clientas.moldePara', { nombre: para.nombre })}</span>
            <button type="button" className="btn-texto" onClick={() => { olvidarPara(); setPara(undefined) }}>{t('clientas.quitarPara')}</button>
          </p>
        )}
      </div>

      <div className="catalogo">
        <section className="buscador" role="search">
          <label className="buscar">
            <span className="visualmente-oculto">{t('catalogo.buscar')}</span>
            <svg className="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Zm5.3-2.2L21 21" /></svg>
            <input type="search" value={f.q} placeholder={t('catalogo.buscarAyuda')} onChange={(e) => setF({ ...f, q: e.target.value })} />
          </label>
        </section>

        {/* Con el teclado, los tipos de prenda y los filtros se pueden saltar (UI_AUDIT G-02). */}
        <a className="saltar saltar-local" href="#resultados" onClick={(e) => { e.preventDefault(); document.getElementById('resultados')?.focus() }}>{t('catalogo.irResultados')}</a>
        {/* Los tipos van en una lista lateral fija (en móvil, una fila de pestañas que se desliza). */}
        <aside className="catalogo-lado" aria-label={t('catalogo.tipoPrenda')}>
          <div className="fila-tipos" ref={filaTipos} role="group" aria-labelledby="h-tipos">
            <h2 id="h-tipos" className="filtro-titulo">{t('catalogo.tipoPrenda')}</h2>
            {opcion('todo', t('catalogo.todosTipos'), !f.tipo, () => setF({ ...f, tipo: undefined }))}
            {tiposVisibles.map((k) => opcion(k, tipoNombre(k), f.tipo === k, () => setF({ ...f, tipo: f.tipo === k ? undefined : k }), facetas.tipo[k] ?? 0))}
          </div>
        </aside>

        {/* Para, tela y dificultad: sobre los resultados. En móvil empiezan plegados para que los resultados se vean sin bajar. */}
        <div className="catalogo-filtros">
          {escritorio ? filtros : (
            <details className="filtros-plegables" open={abiertos} onToggle={(e) => setAbiertos(e.currentTarget.open)}>
              <summary>
                {t('catalogo.filtros')}
                {extras > 0 && <span className="contador">{extras}</span>}
              </summary>
              {filtros}
            </details>
          )}
        </div>

        <div className="resumen-resultados" id="resultados" tabIndex={-1}>
          <p role="status">{t('catalogo.resultados', { count: resultados.length })}</p>
          {hayFiltros && <button className="btn-texto" onClick={() => setF({ q: '' })}>{t(hayFacetas ? 'catalogo.limpiar' : 'catalogo.borrarBusqueda')}</button>}
        </div>

        {resultados.length === 0 ? (
          <div className="aviso sin-resultados">
            <p>{f.q.trim() ? t('catalogo.sinResultadosQ', { q: f.q.trim() }) : t('catalogo.sinResultados')}</p>
            <div className="acciones">
              <button type="button" className="btn-etiqueta" onClick={() => setF({ q: '' })}>{t('catalogo.verTodos')}</button>
              <a className="btn-texto" href="#/fichas/foto">{t('catalogo.desdeFoto')}</a>
            </div>
          </div>
        ) : (
          <ul className="lista-presets">
            {resultados.map((p, i) => (
              <li key={p.slug} style={{ '--i': i } as CSSProperties}>
                <a className="preset" id={`preset-${p.slug}`} href={`#/catalogo/${p.slug}`} data-visto={p.slug === visto || undefined}>
                  <span className="preset-lamina">
                    <img className="lamina" src={p.plano ? `/catalog/planos/${p.slug}.svg` : `/catalog/${p.slug}.svg`} alt="" loading={i < 4 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : undefined} width="320" height="200" />
                    <span className="insignias">
                      {p.molde && <span className="insignia">{t('catalogo.insignia.molde')}</span>}
                      {(p.plano || p.parametrico) && <span className="insignia">{t('catalogo.insignia.plano')}</span>}
                    </span>
                  </span>
                  <strong className="preset-nombre">{p.nombre}</strong>
                  <span className="preset-meta">{p.publico === 'bebe' ? tipoNombre(p.tipo) : t('catalogo.tipoPublico', { tipo: tipoNombre(p.tipo), publico: t(`catalogo.publico.${p.publico}`).toLowerCase() })}</span>
                  <span className="preset-pie">
                    {/* La dificultad en palabra y en puntadas: las hechas, llenas; las que faltan, punteadas (UI_AUDIT S-03). */}
                    <span className="puntadas" title={t('catalogo.dificultad', { n: p.dificultad })}>
                      <span aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} data-llena={n <= p.dificultad || undefined} />)}</span>
                      <span>{t(`catalogo.nivelPalabra.${p.dificultad}`)}</span>
                      <span className="visualmente-oculto">{` (${t('catalogo.dificultad', { n: p.dificultad })})`}</span>
                    </span>
                  </span>
                  <small className="atribucion">{p.attribution}</small>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
