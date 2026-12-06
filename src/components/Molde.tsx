// Molde en pantalla, guiado en 4 pasos (talla → diseño → margen → imprimir) junto a la mesa de corte.
// Los pasos están siempre a la vista con su control principal; lo secundario (medidas de clienta, escalado,
// cada grupo de opciones, cómo armarlo) se abre con un botón, de a uno.
// El dibujo lo hace un Web Worker (useMolde); aquí solo están los controles y el visor.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { MEDIDAS } from '../../catalog/es.ts'
import type { Preset } from '../catalog/buscar.ts'
import { COLORES_TALLAS, legible, type OpcionMeta, type Resultado, type ValorOpcion } from '../molde/motor.ts'
import { PAPELES, planificar, type Papel } from '../molde/impresion.ts'
import { pdfMolde } from '../molde/pdfMolde.ts'
import { TALLAS, rotulo, tallaPorDefecto } from '../molde/tallas.ts'
import { useMolde } from '../molde/useMolde.ts'
import { OPCIONES, opcionesPlano, planoVestidoBano } from '../planos/vestido-bano.ts'

const MARGENES = [0, 0.6, 1, 1.5, 2] // cm
const PX_MM = 96 / 25.4 // 100 % = tamaño real en pantalla (aproximado: depende del monitor)
const GRUPOS = ['fit', 'style', 'length', 'collar', 'closure', 'sleevecap', 'armhole', 'cuffs', 'pockets', 'frontPockets', 'backPockets', 'darts', 'elastic', 'construction', 'advanced']

/** Lo que se guarda en el proyecto (2i): talla, medidas propias (mm) y opciones, con el molde ya dibujado. */
export interface MoldeGuardado {
  tallaId: string
  letra: string
  linea: 'dama' | 'caballero'
  propias: Record<string, number>
  medidas: Record<string, number>
  opciones: Record<string, ValorOpcion>
  resultado: Resultado
}

interface Props {
  preset: Preset
  /** Ajustes con los que abre (el molde guardado en un proyecto). */
  inicial?: { tallaId?: string; propias?: Record<string, number>; opciones?: Record<string, ValorOpcion> }
  /** En un proyecto: guarda estos ajustes en la ficha. */
  guardar?: (m: MoldeGuardado) => Promise<void>
  /** Avisa cada cambio de opciones (la página del diseño las comparte con el plano y la ficha). */
  alCambiar?: (opciones: Record<string, ValorOpcion>) => void
}

export default function Molde({ preset, inicial, guardar, alCambiar }: Props) {
  const { t } = useTranslation()
  const [tallaId, setTallaId] = useState(() => inicial?.tallaId ?? tallaPorDefecto(preset.publico))
  const [propias, setPropias] = useState<Record<string, number>>(inicial?.propias ?? {}) // mm; solo se guardan en un proyecto (guardar)
  const [opciones, setOpciones] = useState<Record<string, ValorOpcion>>(inicial?.opciones ?? {})
  useEffect(() => alCambiar?.(opciones), [opciones, alCambiar])
  const [guardando, setGuardando] = useState<'' | 'si' | 'listo' | 'error'>('')
  const [herramienta, setHerramienta] = useState<'' | 'medidas' | 'escalado'>(() => (inicial?.propias && Object.keys(inicial.propias).length ? 'medidas' : ''))
  const [grupoVisto, setGrupoVisto] = useState<string>()
  const [margenCm, setMargenCm] = useState(1) // 0 = sin margen
  const [zoom, setZoom] = useState<number | 'ajustar'>('ajustar')
  const [papel, setPapel] = useState<Papel>('carta')
  const [armando, setArmando] = useState<'' | 'si' | 'error'>('')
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

  const superponer = herramienta === 'escalado'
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
      sa: Math.round(margenCm * 10),
      ...(superpuestas.length > 1 && { tallas: superpuestas.map((x) => ({ nombre: x.letra, medidas: x.medidas })) }),
    }),
    [medidas, opciones, margenCm, superpuestas],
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
        detalles: [t('molde.detalleMargen', { margen: margenCm ? t('molde.margenCm', { cm: String(margenCm).replace('.', ',') }) : t('molde.sinMargen') }), preset.attribution],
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
  const paginas = (p: Papel) => (resultado ? planificar(resultado.piezas, resultado.ancho, resultado.alto, p).length + (p === 'plotter' ? 0 : 1) : 0)
  // Miniaturas del plano para cada valor de las opciones del vestido de baño (se recalculan al cambiar las demás).
  const planoBase = useMemo(() => (preset.parametrico ? opcionesPlano(opciones) : undefined), [preset.parametrico, opciones])
  const miniaturas = useMemo(() => {
    const m = new Map<string, string>()
    if (!planoBase) return m
    for (const [k, vs] of Object.entries(OPCIONES))
      for (const x of vs) {
        // Solo la vista que cambia: el frente (x 0–200) o, para la espalda, la mitad derecha.
        const svg = planoVestidoBano({ ...planoBase, [k]: x }, { marcas: false }).svg.replace('viewBox="0 0 400 285"', `viewBox="${k === 'espalda' ? 205 : 5} 10 190 270"`)
        m.set(`${k}:${x}`, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)
      }
    return m
  }, [planoBase])
  const miniatura = (k: string, x: string) => miniaturas.get(`${k}:${x}`)
  const cambiosGrupo = (ops: OpcionMeta[]) => ops.filter((o) => o.nombre in opciones && opciones[o.nombre] !== o.dflt).length
  const ocupado = cargando || armando === 'si'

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
    // Opciones del vestido de baño: tarjetas con el plano dibujado con esa opción.
    if (o.tipo === 'list' && preset.parametrico && o.nombre in OPCIONES)
      return (
        <fieldset key={o.nombre} className="opcion-dibujos" title={ayuda}>
          <legend>{o.titulo}</legend>
          {(o.lista ?? []).map((x) => (
            <label key={x}>
              <input type="radio" name={id} value={x} checked={String(v) === x} onChange={() => poner(x)} />
              <img src={miniatura(o.nombre, x)} alt="" />
              <span>{o.etiquetas?.[x] ?? x}</span>
            </label>
          ))}
        </fieldset>
      )
    // Listas cortas: botones en vez de un menú.
    if (o.tipo === 'list' && (o.lista?.length ?? 0) <= 4)
      return (
        <fieldset key={o.nombre} className="opcion-chips" title={ayuda}>
          <legend>{o.titulo}</legend>
          {(o.lista ?? []).map((x) => (
            <label key={x}>
              <input type="radio" name={id} value={x} checked={String(v) === x} onChange={() => poner(x)} />
              <span>{o.etiquetas?.[x] ?? x}</span>
            </label>
          ))}
        </fieldset>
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

  const paso = (n: number, titulo: string, nota: string, cuerpo: ReactNode, valor?: string) => (
    <li className="paso" style={{ '--i': n } as CSSProperties} aria-labelledby={`paso-molde-${n}`}>
      <div className="paso-titulo">
        <span className="paso-n" aria-hidden="true">{n}</span>
        <h2 className="paso-nombre" id={`paso-molde-${n}`}>{titulo}</h2>
        {valor && <span className="paso-valor">{valor}</span>}
      </div>
      <p className="nota paso-molde-nota">{nota}</p>
      <div className="paso-molde-cuerpo">{cuerpo}</div>
    </li>
  )
  /** Botón que abre una herramienta secundaria debajo (una a la vez). */
  const boton = (k: 'medidas' | 'escalado', texto: string) => (
    <button type="button" className="btn-herramienta" aria-expanded={herramienta === k} aria-controls={`h-${k}`}
      onClick={() => { setHerramienta(herramienta === k ? '' : k); if (k === 'escalado') setPropias({}) }}>
      {texto}
    </button>
  )
  const totalCambios = grupos.reduce((n, [, ops]) => n + cambiosGrupo(ops), 0)
  // Pestaña de opciones a la vista: la elegida, o Estilo, o la primera.
  const grupoActivo = grupos.find(([g]) => g === grupoVisto)?.[0] ?? grupos.find(([g]) => g === 'style')?.[0] ?? grupos[0]?.[0]

  const guardarEnFicha = async () => {
    if (!guardar || !resultado || !talla) return
    setGuardando('si')
    try {
      await guardar({ tallaId: talla.id, letra: talla.letra, linea: talla.grupo, propias, medidas, opciones, resultado })
      setGuardando('listo')
    } catch {
      setGuardando('error')
    }
  }

  return (
    <div className="molde">
      {guardar && (
        <div className="molde-guardar" role="group" aria-label={t('proyecto.guardarGrupo')}>
          <p className="nota">{t(superponer ? 'proyecto.sinSuperponer' : 'proyecto.guardarNota')}</p>
          <button type="button" className="btn-etiqueta" disabled={cargando || !resultado || superponer || guardando === 'si'} onClick={() => void guardarEnFicha()}>
            {guardando === 'si' ? t('proyecto.guardando') : t('proyecto.guardar')}
          </button>
          <p role="status" className="nota">{guardando === 'listo' ? t('proyecto.guardado') : ''}</p>
          {guardando === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('proyecto.errorGuardar')}</p>}
        </div>
      )}
      <ol className="pasos-molde" aria-label={t('molde.pasos')}>
        {paso(1, t('molde.paso1'), t('molde.paso1Nota'), (
          <>
            <fieldset className="segmentado">
              <legend className="visualmente-oculto">{t('molde.linea')}</legend>
              {(['dama', 'caballero'] as const).map((g) => (
                <label key={g}>
                  <input type="radio" name="linea" checked={talla?.grupo === g} onChange={() => { setTallaId(`${g}-${talla?.letra ?? 'M'}`); setExtra([]); setPropias({}) }} />
                  <span>{t(`molde.${g}`)}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="tallas-letras">
              <legend className="visualmente-oculto">{t('molde.talla')}</legend>
              {TALLAS.filter((x) => x.grupo === talla?.grupo).map((x) => (
                <label key={x.id} title={t(x.grupo === 'dama' ? 'molde.rotuloDama' : 'molde.rotuloCaballero', rotulo(x))}>
                  <input type="radio" name="talla" value={x.id} checked={x.id === tallaId} onChange={() => { setTallaId(x.id); setPropias({}); setExtra(extra.filter((y) => y !== x.id)) }} />
                  <span>{x.letra}</span>
                </label>
              ))}
            </fieldset>
            {talla && (
              <p className="cinta-medidas" aria-live="polite">
                <span className="medida">{cambiadas ? t('molde.medidasPropias', { count: cambiadas }) : t(talla.grupo === 'dama' ? 'molde.rotuloDama' : 'molde.rotuloCaballero', rotulo(talla))}</span>
                <small>{t('molde.tallasNota')}</small>
              </p>
            )}
            <div className="herramientas">
              {boton('medidas', t('molde.medidas'))}
              {boton('escalado', t('molde.superponer'))}
            </div>
            {herramienta === 'medidas' && <div className="panel-herramienta" id="h-medidas">
              <p className="nota">{t(guardar ? 'proyecto.medidasNota' : 'molde.medidasNota')}</p>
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
            </div>}
            {superponer && talla && (
              <div className="panel-herramienta" id="h-escalado">
                <div className="chips-tallas" role="group" aria-label={t('molde.tallasSuperponer')}>
                  {TALLAS.filter((x) => x.grupo === talla.grupo && x.id !== talla.id).map((x) => (
                    <label key={x.id} className="campo-check chip-talla">
                      <input type="checkbox" checked={extra.includes(x.id)} onChange={(e) => setExtra(e.target.checked ? [...extra, x.id] : extra.filter((y) => y !== x.id))} /> {x.letra}
                    </label>
                  ))}
                </div>
                <p className="nota">{t('molde.superponerNota')}</p>
              </div>
            )}
          </>
        ), cambiadas ? t('molde.aMedida') : undefined)}

        {paso(2, t('molde.paso2'), t('molde.paso2Nota'), grupos.length > 0 && (
          <>
            {/* Los grupos de opciones como separadores de un costurero: uno a la vista, los demás a un toque. */}
            {grupos.length > 1 && (
              <div className="separadores" role="tablist" aria-label={t('molde.gruposOpciones')}>
                {grupos.map(([g, ops]) => {
                  const n = cambiosGrupo(ops)
                  return (
                    <button key={g} type="button" role="tab" id={`tab-${g}`} aria-selected={g === grupoActivo} aria-controls="grupo-opciones" onClick={() => setGrupoVisto(g)}>
                      {t(`molde.grupo.${g}`, { defaultValue: legible(g) })}
                      {n > 0 && <span className="punto-cambio" title={t('molde.cambios', { count: n })}><span className="visualmente-oculto">{t('molde.cambios', { count: n })}</span></span>}
                    </button>
                  )
                })}
              </div>
            )}
            <div className="lista-campos grupo-opciones" id="grupo-opciones" role={grupos.length > 1 ? 'tabpanel' : undefined} aria-labelledby={grupos.length > 1 ? `tab-${grupoActivo}` : undefined}>
              {grupos.find(([g]) => g === grupoActivo)?.[1].map(control)}
            </div>
            {Object.keys(opciones).length > 0 && <button type="button" className="btn-texto" onClick={() => setOpciones({})}>{t('molde.restablecer')}</button>}
          </>
        ), totalCambios ? t('molde.cambios', { count: totalCambios }) : undefined)}

        {paso(3, t('molde.paso3'), t('molde.paso3Nota'), (
          <fieldset className="tallas-letras margenes">
            <legend className="visualmente-oculto">{t('molde.margen')}</legend>
            {MARGENES.map((cm) => (
              <label key={cm}>
                <input type="radio" name="margen" checked={margenCm === cm} onChange={() => setMargenCm(cm)} />
                <span>{cm ? `${String(cm).replace('.', ',')} cm` : t('molde.sinMargenOpcion')}</span>
              </label>
            ))}
          </fieldset>
        ))}

        {paso(4, t('molde.paso4'), t('molde.paso4Nota'), resultado && svgUrl && (
          <>
            <fieldset className="papeles">
              <legend className="visualmente-oculto">{t('molde.papel')}</legend>
              {([...Object.keys(PAPELES), 'plotter'] as Papel[]).map((k) => (
                <label key={k}>
                  <input type="radio" name="papel" value={k} checked={papel === k} onChange={() => setPapel(k)} />
                  <span className="papel-hoja" data-papel={k} aria-hidden="true" />
                  <strong>{t(`molde.papeles.${k}`)}</strong>
                  <small>{t(`molde.papelesNota.${k}`)}</small>
                  <small className="medida">
                    {k === 'plotter'
                      ? t('molde.paginasPlotter', { ancho: Math.ceil(resultado.ancho / 10) + 2, alto: Math.ceil(resultado.alto / 10) + 9 })
                      : t('molde.paginas', { count: paginas(k) })}
                  </small>
                </label>
              ))}
            </fieldset>
            <div className="acciones">
              <button type="button" className="btn-etiqueta" onClick={() => void descargarPdf()} disabled={armando === 'si'}>
                {armando === 'si' ? t('molde.armandoPdf') : t('molde.descargarPdf')}
              </button>
              <a className="btn-texto" href={svgUrl} download={`${preset.slug}-${nombreTallas}.svg`}>{t('molde.descargarSvg')}</a>
            </div>
            {armando === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('molde.errorPdf')}</p>}
            <details className="como-armar">
              <summary>{t('molde.comoArmar')}</summary>
              <ol className="armar">
                {(t('molde.armar', { returnObjects: true }) as string[]).map((x, i) => (
                  <li key={i}><Ilustracion n={i} />{x}</li>
                ))}
              </ol>
            </details>
          </>
        ))}
      </ol>

      <div className="molde-visor">
        <div className="molde-barra" role="toolbar" aria-label={t('molde.zoom')}>
          <button type="button" className="btn-texto" aria-label={t('molde.alejar')} onClick={() => setZoom(Math.max(0.1, escala / 1.5))}>−</button>
          <span className="medida">{Math.round(escala * 100)} %</span>
          <button type="button" className="btn-texto" aria-label={t('molde.acercar')} onClick={() => setZoom(Math.min(4, escala * 1.5))}>+</button>
          <button type="button" className="btn-texto" aria-pressed={zoom === 'ajustar'} onClick={() => setZoom('ajustar')}>{t('molde.ajustar')}</button>
          <button type="button" className="btn-texto" onClick={() => setZoom(1)}>{t('molde.tamanoReal')}</button>
          {resultado && <span className="nota">{t('molde.medidaPapel', { ancho: Math.round(resultado.ancho / 10), alto: Math.round(resultado.alto / 10) })}</span>}
          <span role="status" className="nota">{cargando ? t('molde.dibujando') : armando === 'si' ? t('molde.armandoPdf') : ''}</span>
        </div>
        <div className="costura" data-activa={ocupado || undefined} aria-hidden="true"><span className="aguja" /></div>
        {superpuestas.length > 1 && (
          <ul className="leyenda-tallas" aria-label={t('molde.leyenda')}>
            {superpuestas.map((x, i) => (
              <li key={x.id}><span style={{ background: COLORES_TALLAS[i] }} />{x.letra}</li>
            ))}
          </ul>
        )}
        {error && <p className="aviso" data-tipo="error" role="alert">{t('molde.error')}</p>}
        {resultado && resultado.errores.length > 0 && <p className="aviso" role="alert">{t('molde.avisoMedidas')}</p>}
        <div className="tapete molde-mesa" ref={visor} aria-label={t('molde.mesa')} role="region">
          {svgUrl && resultado && (
            <img key={svgUrl} className="molde-papel" src={svgUrl} alt={t('molde.alt', { nombre: preset.nombre })} width={Math.round(resultado.ancho * PX_MM * escala)} height={Math.round(resultado.alto * PX_MM * escala)} />
          )}
        </div>
        {resultado && resultado.piezas.length > 0 && (
          <>
            <h3 className="piezas-titulo">{t('molde.piezasMolde')}</h3>
            <ol className="piezas-lista">
              {resultado.piezas.map((p) => <li key={p.id}>{p.nombre}</li>)}
            </ol>
          </>
        )}
      </div>
    </div>
  )
}

/** Dibujos de "cómo armarlo": impresora al 100 %, cuadro de 5 cm y rombos que se unen. */
function Ilustracion({ n }: { n: number }) {
  const comun = { width: 56, height: 44, viewBox: '0 0 56 44', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true } as const
  if (n === 0)
    return (
      <svg {...comun}>
        <rect x="10" y="4" width="36" height="12" rx="1" />
        <rect x="4" y="16" width="48" height="16" rx="3" />
        <rect x="12" y="28" width="32" height="14" fill="var(--superficie)" />
        <text x="28" y="39" textAnchor="middle" fontSize="8" fill="currentColor" stroke="none">100%</text>
      </svg>
    )
  if (n === 1)
    return (
      <svg {...comun}>
        <rect x="14" y="6" width="28" height="28" />
        <path d="M14 40h28M14 37v6M42 37v6" />
        <text x="28" y="24" textAnchor="middle" fontSize="8" fill="currentColor" stroke="none">5 cm</text>
      </svg>
    )
  return (
    <svg {...comun}>
      <rect x="3" y="6" width="24" height="32" strokeDasharray="3 2" />
      <rect x="29" y="6" width="24" height="32" strokeDasharray="3 2" />
      <path d="M27 16l-5 6 5 6zM29 16l5 6-5 6z" fill="var(--acento)" stroke="none" />
    </svg>
  )
}
