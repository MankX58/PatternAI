// Catálogo de presets: búsqueda por texto y facetas, sin IA. Los datos vienen de `npm run catalog`.
import { useDeferredValue, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import presetsJson from '../catalog/presets.json'
import { buscar, type Filtros, type Preset } from '../catalog/buscar.ts'
import { PUBLICOS } from '../../catalog/es.ts'
import { guardarBusqueda, leerBusqueda, leerVisto, olvidarVisto } from '../catalog/memoria.ts'

const presets = presetsJson as Preset[]
const TELAS = ['punto', 'plana'] as const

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
  const [abiertos, setAbiertos] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  const q = useDeferredValue(f.q)
  const tipoNombre = (k: string) => t(`catalogo.tipo.${k}`)
  const { resultados, facetas } = useMemo(() => buscar(presets, { ...f, q }, (k) => t(`catalogo.tipo.${k}`)), [f, q, t])
  const hayFiltros = Boolean(f.q || f.tipo || f.publico || f.tela || f.dificultadMax)
  const tipos = Object.keys(t('catalogo.tipo', { returnObjects: true }) as Record<string, string>)

  const chip = (k: 'publico' | 'tela', v: string) => (
    <button key={v} type="button" className="chip" aria-pressed={f[k] === v} onClick={() => setF({ ...f, [k]: f[k] === v ? undefined : v })}>
      {t(`catalogo.${k}.${v}`)} <span className="medida">{facetas[k][v] ?? 0}</span>
    </button>
  )

  return (
    <>
      <div className="encabezado-pagina">
        <div>
          <h1>{t('catalogo.titulo')}</h1>
          <p className="nota">{t('catalogo.intro')}</p>
        </div>
      </div>

      <section className="buscador" role="search">
        <label className="campo">
          <span>{t('catalogo.buscar')}</span>
          <input type="search" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-describedby="ayuda-buscar" />
        </label>
        <p className="nota" id="ayuda-buscar">{t('catalogo.buscarAyuda')}</p>

        {/* En móvil los filtros empiezan plegados para que los resultados se vean sin bajar. */}
        <details className="filtros-plegables" open={abiertos} onToggle={(e) => setAbiertos(e.currentTarget.open)}>
          <summary>{t('catalogo.filtros')}</summary>
        <div className="filtros" role="group" aria-label={t('catalogo.filtros')}>
          <label className="campo">
            <span>{t('catalogo.tipoPrenda')}</span>
            <select value={f.tipo ?? ''} onChange={(e) => setF({ ...f, tipo: e.target.value || undefined })}>
              <option value="">{t('catalogo.todos')}</option>
              {tipos.map((k) => (
                <option key={k} value={k} disabled={!facetas.tipo[k] && f.tipo !== k}>
                  {tipoNombre(k)} ({facetas.tipo[k] ?? 0})
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>{t('catalogo.publicoTitulo')}</legend>
            {PUBLICOS.map((v) => chip('publico', v))}
          </fieldset>
          <fieldset>
            <legend>{t('catalogo.telaTitulo')}</legend>
            {TELAS.map((v) => chip('tela', v))}
          </fieldset>
          <label className="campo">
            <span>{t('catalogo.dificultadTitulo')}</span>
            <select value={f.dificultadMax ?? ''} onChange={(e) => setF({ ...f, dificultadMax: Number(e.target.value) || undefined })}>
              <option value="">{t('catalogo.todos')}</option>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>{t('catalogo.dificultadHasta', { n })}</option>
              ))}
            </select>
          </label>
        </div>
        </details>
      </section>

      <div className="resumen-resultados">
        <p role="status">{t('catalogo.resultados', { count: resultados.length })}</p>
        {hayFiltros && <button className="btn-texto" onClick={() => setF({ q: '' })}>{t('catalogo.limpiar')}</button>}
      </div>

      {resultados.length === 0 ? (
        <p>{t('catalogo.sinResultados')}</p>
      ) : (
        <ul className="lista-presets">
          {resultados.map((p, i) => (
            <li key={p.slug} style={{ '--i': i } as CSSProperties}>
              <a className="preset" id={`preset-${p.slug}`} href={`#/catalogo/${p.slug}`} data-visto={p.slug === visto || undefined}>
                <img className="lamina" src={p.plano ? `/catalog/planos/${p.slug}.svg` : `/catalog/${p.slug}.svg`} alt="" loading="lazy" width="320" height="200" />
                <strong className="preset-nombre">{p.nombre}</strong>
                <span>{p.publico === 'bebe' ? tipoNombre(p.tipo) : t('catalogo.tipoPublico', { tipo: tipoNombre(p.tipo), publico: t(`catalogo.publico.${p.publico}`).toLowerCase() })}</span>
                <span className="nota">{t('catalogo.dificultad', { n: p.dificultad })}</span>
                <small className="atribucion">{p.attribution}</small>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
