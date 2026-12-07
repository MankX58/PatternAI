// Molde en pantalla, guiado en 4 pasos (talla → diseño → margen → imprimir) junto a la mesa de corte.
// Los pasos están siempre a la vista con su control principal; lo secundario (medidas de clienta, escalado,
// cada grupo de opciones, cómo armarlo) se abre con un botón, de a uno.
// El dibujo lo hace un Web Worker (useMolde); aquí solo están los controles y el visor.
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { MEDIDAS } from '../../catalog/es.ts'
import type { AjusteMolde } from '../../shared/schemas/ajustes.ts'
import { conToma, ultimas } from '../../shared/schemas/clienta.ts'
import { leerPara, recargarTaller, useTaller } from '../clientas/taller.ts'
import { api } from '../lib/api.ts'
import type { Preset } from '../catalog/buscar.ts'
import { COLORES_TALLAS, legible, type OpcionMeta, type Resultado, type ValorOpcion } from '../molde/motor.ts'
import { PAPELES, planificar, type Pagina, type Papel } from '../molde/impresion.ts'
import { pdfMolde } from '../molde/pdfMolde.ts'
import { buscarTalla, rotulo, tallaPorDefecto, tallasDe } from '../molde/tallas.ts'
import { useMolde } from '../molde/useMolde.ts'
import { aplicarAjustes } from '../molde/ajustesMolde.ts'
import AjustesMolde, { GuiaAjuste, type Guia } from './AjustesMolde.tsx'
import { opcionesDe, planoDe } from '../planos/index.ts'
import { teclasPestanas } from '../lib/pestanas.ts'

const Tizada = lazy(() => import('./Tizada.tsx'))
const Proyector = lazy(() => import('./Proyector.tsx'))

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
  /** La clienta de esas medidas (4c), si salieron de una. */
  clienta?: { id: string; nombre: string }
  /** Ajustes de la prueba (4e); `resultado` ya los trae aplicados. */
  ajustes: AjusteMolde[]
}

interface Props {
  preset: Preset
  /** Ajustes con los que abre (el molde guardado en un proyecto). */
  inicial?: { tallaId?: string; propias?: Record<string, number>; opciones?: Record<string, ValorOpcion>; clienta?: { id: string; nombre: string }; ajustes?: AjusteMolde[] }
  /** En un proyecto: guarda estos ajustes en la ficha. */
  guardar?: (m: MoldeGuardado) => Promise<void>
  /** En un proyecto: la ficha a la que vuelve la barra de guardar. */
  volverA?: string
  /** Avisa cada cambio de opciones (la página del diseño las comparte con el plano y la ficha). */
  alCambiar?: (opciones: Record<string, ValorOpcion>) => void
}

export default function Molde({ preset, inicial, guardar, volverA, alCambiar }: Props) {
  const { t } = useTranslation()
  const [tallaId, setTallaId] = useState(() => inicial?.tallaId ?? tallaPorDefecto(preset.publico))
  // "Molde para" una clienta (4c, desde la página Clientas): abre con sus medidas, salvo en un proyecto.
  const [para] = useState(() => (guardar || inicial?.propias ? undefined : leerPara()))
  const [propias, setPropias] = useState<Record<string, number>>(inicial?.propias ?? para?.medidas ?? {}) // mm; solo se guardan en un proyecto o en la clienta
  const [clienta, setClienta] = useState(inicial?.clienta ?? (para && { id: para.id, nombre: para.nombre }))
  const [enClienta, setEnClienta] = useState<'' | 'si' | 'listo' | 'error'>('')
  const taller = useTaller()
  const lista = useMemo(() => tallasDe(taller.tabla), [taller.tabla])
  const [opciones, setOpciones] = useState<Record<string, ValorOpcion>>(inicial?.opciones ?? {})
  useEffect(() => alCambiar?.(opciones), [opciones, alCambiar])
  const [guardando, setGuardando] = useState<'' | 'si' | 'listo' | 'error'>('')
  const [guardadoA, setGuardadoA] = useState('')
  const [herramienta, setHerramienta] = useState<'' | 'medidas' | 'escalado'>(() => ((inicial?.propias && Object.keys(inicial.propias).length) || para ? 'medidas' : ''))
  const [grupoVisto, setGrupoVisto] = useState<string>()
  const [direccion, setDireccion] = useState(1) // por dónde entra el contenido al cambiar de pestaña (1 = desde la derecha)
  const [margenCm, setMargenCm] = useState(1) // 0 = sin margen
  const [zoom, setZoom] = useState<number | 'ajustar'>('ajustar')
  const [papel, setPapel] = useState<Papel>('carta')
  const [armando, setArmando] = useState<'' | 'si' | 'error'>('')
  const [extra, setExtra] = useState<string[]>([]) // otras tallas a superponer (ids)
  const [vista, setVista] = useState<'molde' | 'tizada'>('molde')
  const [proyectar, setProyectar] = useState(false)
  // Ajustes de la prueba (4e): se aplican sobre el molde dibujado; todo lo de abajo usa el molde ajustado.
  const [prueba, setPrueba] = useState<AjusteMolde[]>(inicial?.ajustes ?? [])
  const [verAjustes, setVerAjustes] = useState(Boolean(inicial?.ajustes?.length))
  const [guia, setGuia] = useState<Guia>({ tipo: 'largo', r: 60 })
  const cerrarProyector = useCallback(() => setProyectar(false), [])
  const visor = useRef<HTMLDivElement>(null)
  const visorRef = useRef<HTMLDivElement>(null)
  // Tamaño útil de la mesa. Se mide antes de pintar (layout effect) y el molde no se dibuja hasta tenerlo:
  // así no salta de tamaño al cargar.
  const [mesa, setMesa] = useState<{ w: number; h: number }>()

  useLayoutEffect(() => {
    const el = visor.current
    if (!el) return
    const medir = (w: number, h: number) => setMesa((m) => (m && Math.abs(m.w - w) < 1 && Math.abs(m.h - h) < 1 ? m : { w, h }))
    const cs = getComputedStyle(el)
    medir(el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom))
    const ro = new ResizeObserver(([e]) => e && medir(e.contentRect.width, e.contentRect.height))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const superponer = herramienta === 'escalado'
  const talla = buscarTalla(lista, tallaId)
  const base = talla?.medidas
  const medidas = useMemo(() => ({ ...base, ...propias }), [base, propias])
  // Superponer: la talla elegida es la principal (en tinta) y las demás van en color, en orden de talla.
  const superpuestas = useMemo(
    () => (superponer && talla ? [talla, ...lista.filter((x) => x.grupo === talla.grupo && x.id !== talla.id && extra.includes(x.id))] : []),
    [superponer, talla, extra, lista],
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
  const { cargando, resultado: dibujado, error } = useMolde(preset.slug, ajustes)
  const resultado = useMemo(() => dibujado && aplicarAjustes(dibujado, prueba), [dibujado, prueba])

  const svgUrl = useMemo(() => (resultado ? URL.createObjectURL(new Blob([resultado.svg], { type: 'image/svg+xml' })) : undefined), [resultado])
  useEffect(() => () => { if (svgUrl) URL.revokeObjectURL(svgUrl) }, [svgUrl])

  // Ajustar = el molde entero a la vista (ancho y alto), así no aparece la barra de desplazamiento.
  const escala = zoom === 'ajustar' ? (resultado && mesa ? Math.min(1, mesa.w / (resultado.ancho * PX_MM), Math.max(120, mesa.h) / (resultado.alto * PX_MM)) : 1) : zoom
  const grupos = useMemo(() => {
    const g = new Map<string, OpcionMeta[]>()
    for (const o of resultado?.opciones ?? []) g.set(o.grupo, [...(g.get(o.grupo) ?? []), o])
    const orden = (x: string) => (GRUPOS.includes(x) ? GRUPOS.indexOf(x) : GRUPOS.length)
    return [...g].sort(([a], [b]) => orden(a) - orden(b))
  }, [resultado])
  const cambiadas = Object.keys(propias).length
  const clientaActiva = cambiadas ? clienta : undefined
  const aMedida = clientaActiva?.nombre ?? t('molde.aMedida')
  // Tizada: el molde de la talla elegida (sin las superpuestas).
  const tallasTizada = useMemo(
    () => [{ nombre: cambiadas ? aMedida : talla?.letra ?? '', ajustes: { measurements: medidas, options: opciones, sa: Math.round(margenCm * 10) }, cantidad: 1 }],
    [cambiadas, aMedida, talla, medidas, opciones, margenCm],
  )
  const nombreTallas = (superpuestas.length > 1 ? superpuestas.map((x) => x.letra).join('-') : cambiadas ? t('molde.aMedida') : talla?.letra ?? '').replace(/\s+/g, '-')
  const elegirClienta = (id: string) => {
    const c = taller.clientas.find((x) => x.id === id)
    setClienta(c && { id: c.id, nombre: c.nombre })
    setPropias(c ? ultimas(c) : {})
    setEnClienta('')
  }
  const guardarEnClienta = async () => {
    const c = taller.clientas.find((x) => x.id === clientaActiva?.id)
    if (!c) return
    setEnClienta('si')
    try {
      await api.guardarClienta(c.id, { nombre: c.nombre, notas: c.notas, tomas: conToma(c.tomas, propias, new Date().toLocaleDateString('sv')) })
      await recargarTaller()
      setEnClienta('listo')
    } catch {
      setEnClienta('error')
    }
  }

  const descargarPdf = async () => {
    if (!resultado) return
    setArmando('si')
    const tallaTexto = superpuestas.length > 1 ? superpuestas.map((x) => x.letra).join(', ') : cambiadas ? aMedida : talla?.letra ?? ''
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
  // Miniaturas del plano para cada valor de las opciones de un diseño con plano paramétrico (se recalculan al cambiar las demás).
  const plano = planoDe(preset.slug)
  const planoBase = useMemo(() => plano && opcionesDe(plano, opciones), [plano, opciones])
  const miniaturas = useMemo(() => {
    const m = new Map<string, string>()
    if (!plano || !planoBase) return m
    for (const [k, vs] of Object.entries(plano.opciones))
      for (const x of vs) m.set(`${k}:${x}`, plano.miniatura(planoBase, k, x))
    return m
  }, [plano, planoBase])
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
    // Opciones del plano paramétrico: tarjetas con el plano dibujado con esa opción.
    if (o.tipo === 'list' && plano && o.nombre in plano.opciones)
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
  const indiceGrupo = grupos.findIndex(([g]) => g === grupoActivo)

  const guardarEnFicha = async () => {
    if (!guardar || !resultado || !talla) return
    setGuardando('si')
    try {
      await guardar({ tallaId: talla.id, letra: talla.letra, linea: talla.grupo, propias, medidas, opciones, resultado, ajustes: prueba, ...(clientaActiva && { clienta: clientaActiva }) })
      setGuardando('listo')
      setGuardadoA(new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }))
    } catch {
      setGuardando('error')
    }
  }

  return (
    <div className="molde" data-vista={vista}>
      {proyectar && resultado && (
        <Suspense fallback={null}>
          <Proyector svg={resultado.svg} piezas={resultado.piezas} alCerrar={cerrarProyector} />
        </Suspense>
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
              {lista.filter((x) => x.grupo === talla?.grupo).map((x) => (
                <label key={x.id} title={t(x.grupo === 'dama' ? 'molde.rotuloDama' : 'molde.rotuloCaballero', rotulo(x))}>
                  <input type="radio" name="talla" value={x.id} checked={x.id === talla?.id} onChange={() => { setTallaId(x.id); setPropias({}); setExtra(extra.filter((y) => y !== x.id)) }} />
                  <span>{x.letra}</span>
                </label>
              ))}
            </fieldset>
            {talla && (
              <p className="cinta-medidas" aria-live="polite">
                <span className="medida">
                  {clientaActiva ? t('clientas.medidasDeNombre', { nombre: clientaActiva.nombre, count: cambiadas })
                    : cambiadas ? t('molde.medidasPropias', { count: cambiadas })
                    : t(talla.grupo === 'dama' ? 'molde.rotuloDama' : 'molde.rotuloCaballero', rotulo(talla))}
                </span>
                <small>{t(talla.marca ? 'molde.tallasMarcaNota' : 'molde.tallasNota')}</small>
              </p>
            )}
            <div className="herramientas">
              {boton('medidas', t('molde.medidas'))}
              {boton('escalado', t('molde.superponer'))}
            </div>
            {herramienta === 'medidas' && <div className="panel-herramienta" id="h-medidas">
              <p className="nota">{t(guardar ? 'proyecto.medidasNota' : 'molde.medidasNota')}</p>
              {taller.clientas.length > 0 && (
                <div className="molde-clienta">
                  <label className="campo">
                    <span>{t('clientas.medidasDe')}</span>
                    <select value={clientaActiva?.id ?? ''} onChange={(e) => elegirClienta(e.target.value)}>
                      <option value="">{t('clientas.ninguna')}</option>
                      {taller.clientas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                    </select>
                  </label>
                  {clientaActiva && (
                    <button type="button" className="btn-texto" disabled={enClienta === 'si'} onClick={() => void guardarEnClienta()}>
                      {t('clientas.guardarEn', { nombre: clientaActiva.nombre })}
                    </button>
                  )}
                  <span role="status" className="nota">{enClienta === 'listo' ? t('clientas.guardadas') : ''}</span>
                  {enClienta === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('clientas.error')}</p>}
                </div>
              )}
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
                  {lista.filter((x) => x.grupo === talla.grupo && x.id !== talla.id).map((x) => (
                    <label key={x.id} className="campo-check chip-talla">
                      <input type="checkbox" checked={extra.includes(x.id)} onChange={(e) => setExtra(e.target.checked ? [...extra, x.id] : extra.filter((y) => y !== x.id))} /> {x.letra}
                    </label>
                  ))}
                </div>
                <p className="nota">{t('molde.superponerNota')}</p>
              </div>
            )}
          </>
        ), cambiadas ? aMedida : undefined)}

        {paso(2, t('molde.paso2'), t('molde.paso2Nota'), grupos.length > 0 && (
          <>
            {/* Los grupos de opciones como separadores de un costurero: uno a la vista, los demás a un toque. */}
            {grupos.length > 1 && (
              <div className="separadores" role="tablist" aria-label={t('molde.gruposOpciones')} onKeyDown={teclasPestanas}>
                {grupos.map(([g, ops]) => {
                  const n = cambiosGrupo(ops)
                  return (
                    <button key={g} type="button" role="tab" id={`tab-${g}`} aria-selected={g === grupoActivo} tabIndex={g === grupoActivo ? 0 : -1} aria-controls="grupo-opciones" onClick={() => { setDireccion(grupos.findIndex(([x]) => x === g) >= indiceGrupo ? 1 : -1); setGrupoVisto(g) }}>
                      {t(`molde.grupo.${g}`, { defaultValue: legible(g) })}
                      {n > 0 && <span className="punto-cambio" title={t('molde.cambios', { count: n })}><span className="visualmente-oculto">{t('molde.cambios', { count: n })}</span></span>}
                    </button>
                  )
                })}
              </div>
            )}
            <div className="grupo-opciones" id="grupo-opciones" role={grupos.length > 1 ? 'tabpanel' : undefined} aria-labelledby={grupos.length > 1 ? `tab-${grupoActivo}` : undefined}>
              <div className="grupo-opciones-hoja" key={grupoActivo} style={{ '--dir': direccion } as CSSProperties}>
                {grupos.find(([g]) => g === grupoActivo)?.[1].map(control)}
              </div>
            </div>
            {Object.keys(opciones).length > 0 && <button type="button" className="btn-texto" onClick={() => setOpciones({})}>{t('molde.restablecer')}</button>}
            <div className="herramientas">
              <button type="button" className="btn-herramienta" aria-expanded={verAjustes} aria-controls="h-ajustes" onClick={() => setVerAjustes(!verAjustes)}>
                {prueba.length ? t('ajustes.abrirCon', { count: prueba.length }) : t('ajustes.abrir')}
              </button>
            </div>
            {verAjustes && resultado && (
              <div className="panel-herramienta" id="h-ajustes">
                <AjustesMolde piezas={resultado.piezas} ajustes={prueba} cambiar={setPrueba} guia={guia} setGuia={setGuia} guardable={Boolean(guardar)} />
              </div>
            )}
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
            <VistaHojas paginas={planificar(resultado.piezas, resultado.ancho, resultado.alto, papel)} papel={papel} src={svgUrl} molde={resultado} />
            <div className="acciones">
              <button type="button" className="btn-etiqueta" onClick={() => void descargarPdf()} disabled={armando === 'si'}>
                {armando === 'si' ? t('molde.armandoPdf') : t('molde.descargarPdf')}
              </button>
              <a className="btn-texto" href={svgUrl} download={`${preset.slug}-${nombreTallas}.svg`}>{t('molde.descargarSvg')}</a>
              <button type="button" className="btn-texto" onClick={() => setProyectar(true)}>{t('proyector.proyectar')}</button>
            </div>
            {armando === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('molde.errorPdf')}</p>}
            {/* El siguiente paso después de imprimir (UI_AUDIT U-02); en un proyecto la ficha ya existe. */}
            {!guardar && <p className="nota">{t('molde.siguienteFicha')} <a href={`#/catalogo/${preset.slug}/ficha`}>{t('molde.irFicha')}</a></p>}
            <button type="button" className="btn-herramienta" aria-pressed={vista === 'tizada'} onClick={() => { setVista('tizada'); visorRef.current?.scrollIntoView({ block: 'nearest' }) }}>{t('molde.verTizada')}</button>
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

      <div className="molde-visor" ref={visorRef}>
        <div className="segmentos vistas-mesa" role="tablist" aria-label={t('molde.vistas')} onKeyDown={teclasPestanas}>
          {(['molde', 'tizada'] as const).map((v) => (
            <button key={v} type="button" role="tab" id={`vista-${v}`} aria-selected={vista === v} tabIndex={vista === v ? 0 : -1} aria-controls={`panel-${v}`} onClick={() => setVista(v)}>
              {t(v === 'molde' ? 'molde.vistaMolde' : 'molde.vistaTizada')}
            </button>
          ))}
        </div>
        {vista === 'tizada' && (
          <div id="panel-tizada" role="tabpanel" aria-labelledby="vista-tizada" className="molde-tizada">
            <Suspense fallback={<p role="status">{t('tizada.calculando')}</p>}>
              <Tizada slug={preset.slug} nombre={preset.nombre} tallas={tallasTizada} ajustesMolde={prueba} prendasEditable />
            </Suspense>
          </div>
        )}
        <div id="panel-molde" role="tabpanel" aria-labelledby="vista-molde" hidden={vista !== 'molde'}>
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
        <div className="tapete molde-mesa" ref={visor} aria-label={t('molde.mesa')} role="region" tabIndex={0 /* se desliza con las flechas (WCAG 2.1.1) */}>
          {svgUrl && resultado && mesa && (
            // Con los ajustes abiertos, tocar el molde elige la pieza y el punto del ajuste.
            <div className="molde-hoja" data-tocar={verAjustes || undefined} onClick={(e) => {
              if (!verAjustes) return
              const caja = e.currentTarget.getBoundingClientRect()
              const k = caja.width / resultado.ancho
              const [x, y] = [(e.clientX - caja.left) / k, (e.clientY - caja.top) / k]
              const p = resultado.piezas.find((q) => x >= q.x && x <= q.x + q.ancho && y >= q.y && y <= q.y + q.alto)
              if (p) setGuia({ ...guia, punto: { pieza: p.id, x: Math.round(x - p.x), y: Math.round(y - p.y) } })
            }}>
              <img key={svgUrl} className="molde-papel" src={svgUrl} alt={t('molde.alt', { nombre: preset.nombre })} width={Math.round(resultado.ancho * PX_MM * escala)} height={Math.round(resultado.alto * PX_MM * escala)} />
              {verAjustes && <GuiaAjuste guia={guia} piezas={resultado.piezas} ancho={resultado.ancho} alto={resultado.alto} />}
            </div>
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
      {guardar && (
        // Barra fija abajo (UI_AUDIT M-01): un solo principal, la hora del último guardado y la vuelta a la ficha.
        <div className="barra-ficha molde-guardar" role="group" aria-label={t('proyecto.guardarGrupo')}>
          <button type="button" className="btn-etiqueta" disabled={cargando || !resultado || superponer || guardando === 'si'} onClick={() => void guardarEnFicha()}>
            {guardando === 'si' ? t('proyecto.guardando') : t('proyecto.guardar')}
          </button>
          <p className="estado" role="status" data-estado={guardando === 'error' ? 'error' : undefined}>
            {guardando === 'error' ? t('proyecto.errorGuardar')
              : superponer ? t('proyecto.sinSuperponer')
              : guardadoA ? t('proyecto.guardadoA', { hora: guardadoA })
              : <span className="solo-ancho">{t('proyecto.guardarNota')}</span>}
          </p>
          {volverA && <a className="btn-texto" href={volverA}>{t('proyecto.volverFicha')}</a>}
        </div>
      )}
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

/**
 * Vista previa de la impresión: cada hoja en miniatura con su trozo del molde (la portada, con el cuadro de prueba).
 * Un dibujo por hoja con el SVG recortado por CSS: no se rasteriza nada.
 */
function VistaHojas({ paginas, papel, src, molde }: { paginas: Pagina[]; papel: Papel; src: string; molde: Resultado }) {
  const { t } = useTranslation()
  const ALTO = 74 // px de alto de cada miniatura
  const hojas = papel === 'plotter' ? paginas : [{ ...PAPELES[papel], colocadas: [], portada: true }, ...paginas]
  return (
    <figure className="vista-hojas">
      <ol className="vista-hojas-fila" aria-label={t('molde.vistaHojas', { count: hojas.length })} key={papel} tabIndex={0}>
        {hojas.map((h, i) => {
          const k = ALTO / Math.max(h.alto, papel === 'plotter' ? h.ancho * 0.75 : 0)
          return (
            <li key={i} className="vista-hoja" data-portada={'portada' in h || undefined} style={{ width: h.ancho * k, height: h.alto * k, '--i': Math.min(i, 12) } as CSSProperties}>
              {'portada' in h && <span className="vista-cuadro" style={{ width: 50 * k, height: 50 * k }} />}
              {h.colocadas.map((c, j) => (
                <span key={j} className="vista-trozo" style={{ left: c.x * k, top: c.y * k, width: c.recorte.ancho * k, height: c.recorte.alto * k }}>
                  <img src={src} alt="" style={{ width: molde.ancho * k, height: molde.alto * k, left: -c.recorte.x * k, top: -c.recorte.y * k }} />
                </span>
              ))}
              {(h as Pagina).tramo && <small className="vista-tramo" aria-hidden="true">{(h as Pagina).tramo?.etiqueta}</small>}
            </li>
          )
        })}
      </ol>
      <figcaption className="nota">{t(papel === 'plotter' ? 'molde.vistaPlotter' : 'molde.vistaNota')}</figcaption>
    </figure>
  )
}
