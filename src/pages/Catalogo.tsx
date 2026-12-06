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

  // Tipos con patrones para la búsqueda actual, los más poblados primero (y el elegido aunque quede en 0).
  const tiposVisibles = tipos.filter((k) => facetas.tipo[k] || f.tipo === k).sort((a, b) => (facetas.tipo[b] ?? 0) - (facetas.tipo[a] ?? 0))
  const extras = [f.publico, f.tela, f.dificultadMax].filter(Boolean).length
  const [verTipos, setVerTipos] = useState(false)
  const MAX_TIPOS = 8
  const recortar = !verTipos && tiposVisibles.length > MAX_TIPOS + 1
  const tiposChips = recortar ? tiposVisibles.filter((k, i) => i < MAX_TIPOS || k === f.tipo) : tiposVisibles

  return (
    <>
      <div className="catalogo-cabeza">
        <h1>{t('catalogo.titulo')}</h1>
        <p>{t('catalogo.intro')}</p>
      </div>

      <section className="buscador" role="search">
        <label className="buscar">
          <span className="visualmente-oculto">{t('catalogo.buscar')}</span>
          <svg className="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Zm5.3-2.2L21 21" /></svg>
          <input type="search" value={f.q} placeholder={t('catalogo.buscarAyuda')} onChange={(e) => setF({ ...f, q: e.target.value })} />
        </label>

        <div className="fila-tipos" role="group" aria-label={t('catalogo.tipoPrenda')}>
          <button type="button" className="chip" aria-pressed={!f.tipo} onClick={() => setF({ ...f, tipo: undefined })}>{t('catalogo.todosTipos')}</button>
          {tiposChips.map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={f.tipo === k} onClick={() => setF({ ...f, tipo: f.tipo === k ? undefined : k })}>
              {tipoNombre(k)} <span className="medida">{facetas.tipo[k] ?? 0}</span>
            </button>
          ))}
          {recortar && (
            <button type="button" className="chip chip-mas" onClick={() => setVerTipos(true)}>
              {t('catalogo.masTipos', { n: tiposVisibles.length - tiposChips.length })}
            </button>
          )}
        </div>

        {/* En móvil los demás filtros empiezan plegados para que los resultados se vean sin bajar. */}
        <details className="filtros-plegables" open={abiertos} onToggle={(e) => setAbiertos(e.currentTarget.open)}>
          <summary>
            {t('catalogo.filtros')}
            {extras > 0 && <span className="contador">{extras}</span>}
          </summary>
          <div className="filtros" role="group" aria-label={t('catalogo.filtros')}>
            <fieldset>
              <legend>{t('catalogo.publicoTitulo')}</legend>
              {PUBLICOS.map((v) => chip('publico', v))}
            </fieldset>
            <fieldset>
              <legend>{t('catalogo.telaTitulo')}</legend>
              {TELAS.map((v) => chip('tela', v))}
            </fieldset>
            <fieldset>
              <legend>{t('catalogo.dificultadTitulo')}</legend>
              {[2, 3].map((n) => (
                <button key={n} type="button" className="chip" aria-pressed={f.dificultadMax === n} onClick={() => setF({ ...f, dificultadMax: f.dificultadMax === n ? undefined : n })}>
                  {t(`catalogo.nivel.${n}`)}
                </button>
              ))}
            </fieldset>
          </div>
        </details>
      </section>

      <div className="resumen-resultados">
        <p role="status">{t('catalogo.resultados', { count: resultados.length })}</p>
        {hayFiltros && <button className="btn-texto" onClick={() => setF({ q: '' })}>{t('catalogo.limpiar')}</button>}
      </div>

      {resultados.length === 0 ? (
        <p className="aviso">{t('catalogo.sinResultados')}</p>
      ) : (
        <ul className="lista-presets">
          {resultados.map((p, i) => (
            <li key={p.slug} style={{ '--i': i } as CSSProperties}>
              <a className="preset" id={`preset-${p.slug}`} href={`#/catalogo/${p.slug}`} data-visto={p.slug === visto || undefined}>
                <span className="preset-lamina">
                  <img className="lamina" src={p.plano ? `/catalog/planos/${p.slug}.svg` : `/catalog/${p.slug}.svg`} alt="" loading="lazy" width="320" height="200" />
                  <span className="insignias">
                    {p.molde && <span className="insignia">{t('catalogo.insignia.molde')}</span>}
                    {(p.plano || p.parametrico) && <span className="insignia">{t('catalogo.insignia.plano')}</span>}
                  </span>
                </span>
                <strong className="preset-nombre">{p.nombre}</strong>
                <span className="preset-meta">{p.publico === 'bebe' ? tipoNombre(p.tipo) : t('catalogo.tipoPublico', { tipo: tipoNombre(p.tipo), publico: t(`catalogo.publico.${p.publico}`).toLowerCase() })}</span>
                <span className="preset-pie">
                  <span className="puntadas" title={t('catalogo.dificultad', { n: p.dificultad })}>
                    {[1, 2, 3, 4, 5].map((n) => <i key={n} data-llena={n <= p.dificultad || undefined} />)}
                    <span className="visualmente-oculto">{t('catalogo.dificultad', { n: p.dificultad })}</span>
                  </span>
                </span>
                <small className="atribucion">{p.attribution}</small>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
