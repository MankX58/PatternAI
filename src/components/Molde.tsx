// Molde en pantalla: talla de muestra o medidas propias, opciones del diseño, margen de costura y zoom.
// El dibujo lo hace un Web Worker (useMolde); aquí solo están los controles y el visor.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MEDIDAS } from '../../catalog/es.ts'
import type { Preset } from '../catalog/buscar.ts'
import { COLORES_TALLAS, legible, type OpcionMeta, type ValorOpcion } from '../molde/motor.ts'
import { PAPELES, planificar, type Papel } from '../molde/impresion.ts'
import { pdfMolde } from '../molde/pdfMolde.ts'
import { TALLAS, rotulo, tallaPorDefecto } from '../molde/tallas.ts'
import { useMolde } from '../molde/useMolde.ts'

const PX_MM = 96 / 25.4 // 100 % = tamaño real en pantalla (aproximado: depende del monitor)
const GRUPOS = ['fit', 'style', 'length', 'collar', 'closure', 'sleevecap', 'armhole', 'cuffs', 'pockets', 'frontPockets', 'backPockets', 'darts', 'elastic', 'construction', 'advanced']

export default function Molde({ preset }: { preset: Preset }) {
  const { t } = useTranslation()
  const [tallaId, setTallaId] = useState(() => tallaPorDefecto(preset.publico))
  const [propias, setPropias] = useState<Record<string, number>>({}) // mm; solo en esta pantalla, no se guardan
  const [opciones, setOpciones] = useState<Record<string, ValorOpcion>>({})
  const [conMargen, setConMargen] = useState(true)
  const [margenCm, setMargenCm] = useState(1)
  const [zoom, setZoom] = useState<number | 'ajustar'>('ajustar')
  const [papel, setPapel] = useState<Papel>('carta')
  const [armando, setArmando] = useState<'' | 'si' | 'error'>('')
  const [superponer, setSuperponer] = useState(false)
  const [extra, setExtra] = useState<string[]>([]) // otras tallas a superponer (ids)
  const visor = useRef<HTMLDivElement>(null)
  const [anchoVisor, setAnchoVisor] = useState(800)

  useEffect(() => {
    const el = visor.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => e && setAnchoVisor(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const talla = TALLAS.find((x) => x.id === tallaId) ?? TALLAS[0]
  const base = talla?.medidas
  const medidas = useMemo(() => ({ ...base, ...propias }), [base, propias])
  // Superponer: la talla elegida es la principal (en tinta) y las demás van en color, en orden de talla.
  const superpuestas = useMemo(
    () => (superponer && talla ? [talla, ...TALLAS.filter((x) => x.grupo === talla.grupo && x.id !== talla.id && extra.includes(x.id))] : []),
    [superponer, talla, extra],
  )
  const ajustes = useMemo(
    () => ({
      measurements: medidas,
      options: opciones,
      sa: conMargen ? Math.round(margenCm * 10) : 0,
      ...(superpuestas.length > 1 && { tallas: superpuestas.map((x) => ({ nombre: x.letra, medidas: x.medidas })) }),
    }),
    [medidas, opciones, conMargen, margenCm, superpuestas],
  )
  const { cargando, resultado, error } = useMolde(preset.slug, ajustes)

  const svgUrl = useMemo(() => (resultado ? URL.createObjectURL(new Blob([resultado.svg], { type: 'image/svg+xml' })) : undefined), [resultado])
  useEffect(() => () => { if (svgUrl) URL.revokeObjectURL(svgUrl) }, [svgUrl])

  const escala = zoom === 'ajustar' ? (resultado ? Math.min(1, (anchoVisor - 16) / (resultado.ancho * PX_MM)) : 1) : zoom
  const grupos = useMemo(() => {
    const g = new Map<string, OpcionMeta[]>()
    for (const o of resultado?.opciones ?? []) g.set(o.grupo, [...(g.get(o.grupo) ?? []), o])
    const orden = (x: string) => (GRUPOS.includes(x) ? GRUPOS.indexOf(x) : GRUPOS.length)
    return [...g].sort(([a], [b]) => orden(a) - orden(b))
  }, [resultado])
  const cambiadas = Object.keys(propias).length
  const nombreTallas = (superpuestas.length > 1 ? superpuestas.map((x) => x.letra).join('-') : cambiadas ? t('molde.aMedida') : talla?.letra ?? '').replace(/\s+/g, '-')

  const descargarPdf = async () => {
    if (!resultado) return
    setArmando('si')
    const tallaTexto = superpuestas.length > 1 ? superpuestas.map((x) => x.letra).join(', ') : cambiadas ? t('molde.aMedida') : talla?.letra ?? ''
    try {
      const blob = await pdfMolde(resultado.svg, resultado.ancho, resultado.alto, resultado.piezas, papel, {
        titulo: t('molde.tituloImpresion', { nombre: preset.nombre, talla: tallaTexto }),
        detalles: [t('molde.detalleMargen', { margen: conMargen ? t('molde.margenCm', { cm: margenCm }) : t('molde.sinMargen') }), preset.attribution],
        ...(superpuestas.length > 1 && { leyenda: superpuestas.map((x, i) => ({ nombre: x.letra, color: COLORES_TALLAS[i] ?? '#000' })) }),
        prueba: t('molde.prueba'),
        instrucciones: t('molde.instrucciones', { returnObjects: true }) as string[],
        piezas: t('molde.indicePiezas'),
        piezaEn: (nombre, paginas) => t('molde.piezaEn', { nombre, paginas }),
        piezaUnida: (nombre, paginas, filas, columnas) => t('molde.piezaUnida', { nombre, paginas, filas, columnas }),
        pagina: (n, total) => t('molde.paginaDe', { n, total }),
        escala: t('molde.escalaPdf'),
        tramo: (nombre, etiqueta) => t('molde.tramo', { nombre, etiqueta }),
        recorta: (vecina) => t('molde.recorta', { vecina }),
        pegaAqui: (vecina) => t('molde.pegaAqui', { vecina }),
      })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `${preset.slug}-${nombreTallas}-${papel}.pdf`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
      setArmando('')
    } catch {
      setArmando('error')
    }
  }
  const paginasPdf = resultado && papel !== 'plotter' ? planificar(resultado.piezas, resultado.ancho, resultado.alto, papel).length + 1 : 1

  const control = (o: OpcionMeta) => {
    const v = opciones[o.nombre] ?? o.dflt
    const id = `op-${o.nombre}`
    const poner = (x: ValorOpcion) => setOpciones({ ...opciones, [o.nombre]: x })
    const ayuda = o.ayuda
    const etiqueta = (valor?: string) => (
      <span>
        {o.titulo}
        {valor !== undefined && <output htmlFor={id} className="medida"> {valor}</output>}
      </span>
    )
    if (o.tipo === 'bool')
      return (
        <label key={o.nombre} htmlFor={id} className="campo campo-check" title={ayuda}>
          <input id={id} type="checkbox" checked={Boolean(v)} onChange={(e) => poner(e.target.checked)} /> {etiqueta()}
        </label>
      )
    if (o.tipo === 'list')
      return (
        <label key={o.nombre} htmlFor={id} className="campo" title={ayuda}>
          {etiqueta()}
          <select id={id} value={String(v)} onChange={(e) => poner(e.target.value)}>
            {(o.lista ?? []).map((x) => (
              <option key={x} value={x}>{o.etiquetas?.[x] ?? x}</option>
            ))}
          </select>
        </label>
      )
    if (o.tipo === 'count' || o.tipo === 'mm') {
      const cm = o.tipo === 'mm'
      return (
        <label key={o.nombre} htmlFor={id} className="campo" title={ayuda}>
          {etiqueta(cm ? 'cm' : undefined)}
          <input id={id} type="number" inputMode="decimal" step={cm ? 0.1 : 1} min={o.min !== undefined ? (cm ? o.min / 10 : o.min) : undefined} max={o.max !== undefined ? (cm ? o.max / 10 : o.max) : undefined}
            value={cm ? Number(v) / 10 : Number(v)} onChange={(e) => e.target.value !== '' && poner(cm ? Number(e.target.value) * 10 : Math.round(Number(e.target.value)))} />
        </label>
      )
    }
    const pct = o.tipo === 'pct'
    const mostrar = pct ? `${Math.round(Number(v) * 1000) / 10} %` : `${Math.round(Number(v) * 10) / 10}°`
    return (
      <label key={o.nombre} htmlFor={id} className="campo campo-rango" title={ayuda}>
        {etiqueta(mostrar)}
        <input id={id} type="range" min={o.min} max={o.max} step={pct ? 0.001 : 0.1} value={Number(v)} onChange={(e) => poner(Number(e.target.value))} />
      </label>
    )
  }

  return (
    <div className="molde">
      <div className="molde-controles">
        <label className="campo">
          <span>{t('molde.talla')}</span>
          <select value={tallaId} onChange={(e) => { setTallaId(e.target.value); setPropias({}) }}>
            {(['dama', 'caballero'] as const).map((g) => (
              <optgroup key={g} label={t(`molde.${g}`)}>
                {TALLAS.filter((x) => x.grupo === g).map((x) => (
                  <option key={x.id} value={x.id}>{`${x.letra} · ${t(g === 'dama' ? 'molde.rotuloDama' : 'molde.rotuloCaballero', rotulo(x))}`}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <p className="nota">{t('molde.tallasNota')}</p>

        <fieldset className="grupo-molde">
          <legend>{t('molde.superponer')}</legend>
          <label className="campo campo-check">
            <input type="checkbox" checked={superponer} onChange={(e) => { setSuperponer(e.target.checked); setPropias({}) }} /> <span>{t('molde.superponerVarias')}</span>
          </label>
          {superponer && talla && (
            <div className="chips-tallas" role="group" aria-label={t('molde.tallasSuperponer')}>
              {TALLAS.filter((x) => x.grupo === talla.grupo && x.id !== talla.id).map((x) => (
                <label key={x.id} className="campo-check chip-talla">
                  <input type="checkbox" checked={extra.includes(x.id)} onChange={(e) => setExtra(e.target.checked ? [...extra, x.id] : extra.filter((y) => y !== x.id))} /> {x.letra}
                </label>
              ))}
            </div>
          )}
          {superponer && <p className="nota">{t('molde.superponerNota')}</p>}
        </fieldset>

        {!superponer && <details className="grupo-molde">
          <summary>{cambiadas ? t('molde.medidasPropias', { count: cambiadas }) : t('molde.medidas')}</summary>
          <p className="nota">{t('molde.medidasNota')}</p>
          <div className="rejilla-campos">
            {[...preset.medidas, ...preset.medidasOpcionales].map((k) => (
              <label key={k} className="campo">
                <span>{MEDIDAS[k] ?? k} <span className="medida">cm</span></span>
                <input type="number" inputMode="decimal" step={0.1} min={1} max={300} value={Math.round((medidas[k] ?? 0)) / 10}
                  onChange={(e) => { const n = Number(e.target.value); if (n > 0 && n <= 300) setPropias({ ...propias, [k]: Math.round(n * 10) }) }} />
              </label>
            ))}
          </div>
          {cambiadas > 0 && <button type="button" className="btn-texto" onClick={() => setPropias({})}>{t('molde.volverTalla')}</button>}
        </details>}

        <fieldset className="grupo-molde">
          <legend>{t('molde.margen')}</legend>
          <label className="campo campo-check">
            <input type="checkbox" checked={conMargen} onChange={(e) => setConMargen(e.target.checked)} /> <span>{t('molde.conMargen')}</span>
          </label>
          {conMargen && (
            <label className="campo">
              <span>{t('molde.anchoMargen')}</span>
              <input type="number" inputMode="decimal" min={0.3} max={5} step={0.1} value={margenCm} onChange={(e) => Number(e.target.value) > 0 && setMargenCm(Number(e.target.value))} />
            </label>
          )}
        </fieldset>

        {grupos.map(([g, ops]) => (
          <details key={g} className="grupo-molde">
            <summary>{t(`molde.grupo.${g}`, { defaultValue: legible(g) })} <span className="medida">{ops.length}</span></summary>
            <div className="rejilla-campos">{ops.map(control)}</div>
          </details>
        ))}
        {Object.keys(opciones).length > 0 && <button type="button" className="btn-texto" onClick={() => setOpciones({})}>{t('molde.restablecer')}</button>}
      </div>

      <div className="molde-visor">
        <div className="molde-barra" role="toolbar" aria-label={t('molde.zoom')}>
          <button type="button" className="btn-texto" aria-label={t('molde.alejar')} onClick={() => setZoom(Math.max(0.1, escala / 1.5))}>−</button>
          <span className="medida">{Math.round(escala * 100)} %</span>
          <button type="button" className="btn-texto" aria-label={t('molde.acercar')} onClick={() => setZoom(Math.min(4, escala * 1.5))}>+</button>
          <button type="button" className="btn-texto" aria-pressed={zoom === 'ajustar'} onClick={() => setZoom('ajustar')}>{t('molde.ajustar')}</button>
          <button type="button" className="btn-texto" onClick={() => setZoom(1)}>{t('molde.tamanoReal')}</button>
          {resultado && <span className="nota">{t('molde.medidaPapel', { ancho: Math.round(resultado.ancho / 10), alto: Math.round(resultado.alto / 10) })}</span>}
          <span role="status" className="nota">{cargando ? t('molde.dibujando') : ''}</span>
        </div>
        {superpuestas.length > 1 && (
          <ul className="leyenda-tallas" aria-label={t('molde.leyenda')}>
            {superpuestas.map((x, i) => (
              <li key={x.id}><span style={{ background: COLORES_TALLAS[i] }} />{x.letra}</li>
            ))}
          </ul>
        )}
        {resultado && svgUrl && (
          <div className="molde-salida">
            <label className="campo">
              <span>{t('molde.papel')}</span>
              <select value={papel} onChange={(e) => setPapel(e.target.value as Papel)}>
                {([...Object.keys(PAPELES), 'plotter'] as Papel[]).map((k) => <option key={k} value={k}>{t(`molde.papeles.${k}`)}</option>)}
              </select>
            </label>
            <span className="nota">
              {papel === 'plotter'
                ? t('molde.paginasPlotter', { ancho: Math.ceil(resultado.ancho / 10) + 2, alto: Math.ceil(resultado.alto / 10) + 9 })
                : t('molde.paginas', { count: paginasPdf })}
            </span>
            <button type="button" className="btn-etiqueta" onClick={() => void descargarPdf()} disabled={armando === 'si'}>
              {armando === 'si' ? t('molde.armandoPdf') : t('molde.descargarPdf')}
            </button>
            <a className="btn-texto" href={svgUrl} download={`${preset.slug}-${nombreTallas}.svg`}>{t('molde.descargarSvg')}</a>
          </div>
        )}
        {armando === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('molde.errorPdf')}</p>}
        {error && <p className="aviso" data-tipo="error" role="alert">{t('molde.error')}</p>}
        {resultado && resultado.errores.length > 0 && <p className="aviso" role="alert">{t('molde.avisoMedidas')}</p>}
        <div className="molde-lienzo" ref={visor}>
          {svgUrl && resultado && (
            <img src={svgUrl} alt={t('molde.alt', { nombre: preset.nombre })} width={Math.round(resultado.ancho * PX_MM * escala)} height={Math.round(resultado.alto * PX_MM * escala)} />
          )}
        </div>
      </div>
    </div>
  )
}
