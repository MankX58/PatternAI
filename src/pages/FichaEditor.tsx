// Editor de la ficha (Formato Taller): autoguardado con control de rev, plano con números y lupas, y descarga del xlsx.
import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import Volver from '../components/Volver.tsx'
import type { Croquis, FichaDoc, SlotGuardado } from '../../shared/schemas/ficha.ts'
import { IMAGE_MAX_BYTES } from '../../shared/limits.ts'
import { ApiError, api } from '../lib/api.ts'
import { reencodar } from '../lib/imagen.ts'
import { Tablas } from '../components/PlantillaTipo.tsx'
import HojaA4 from '../components/HojaA4.tsx'
import Origen from '../components/Origen.tsx'
import { avance } from '../ficha/avance.ts'
import { componerPlano } from '../ficha/componer.ts'
import { claveCelda, completarVariantes, degradadoDe, dibujarPaleta, hexDe, paletaDe, ranuraPaleta } from '../ficha/paleta.ts'
import { Degradado } from '../components/Degradado.tsx'
import { avisar, confirmar } from '../lib/avisos.ts'

const CompositorPlano = lazy(() => import('../components/CompositorPlano.tsx'))
const HojasFicha = lazy(() => import('../components/HojasFicha.tsx'))
const Compartir = lazy(() => import('../components/Compartir.tsx'))
const VACIO: Croquis = { callouts: [], lupas: [] }

type Estado = 'guardado' | 'pendiente' | 'guardando' | 'error' | 'conflicto'
const META = ['ficha', 'fecha', 'responsable', 'marca', 'linea', 'coleccion', 'tipoPrenda'] as const

/** Elemento i de un arreglo que el índice ya garantiza (viene de un .map sobre el mismo arreglo). */
const en = <T,>(a: T[], i: number): T => a[i] as T

const aNumero = (s: string) => (s.trim() === '' ? null : Math.max(0, Math.trunc(Number(s.replace(/\D/g, '')) || 0)))

export default function FichaEditor({ id }: { id: string }) {
  const { t } = useTranslation()
  const [doc, setDoc] = useState<FichaDoc>()
  const [falla, setFalla] = useState<'noEncontrada' | 'red'>()
  const [estado, setEstado] = useState<Estado>('guardado')
  const [boceto, setBoceto] = useState<number>() // versión del plano (compuesto) para el src; undefined = sin plano
  // Dibujo base del compositor: 'plano.base' o, en fichas de antes de la 3c, el mismo plano subido.
  const [base, setBase] = useState<{ slot: 'plano' | 'plano.base'; v: number }>()
  const [componiendo, setComponiendo] = useState(false)
  const compuesto = useRef<string>(undefined) // clave del croquis con el que se armó el plano guardado
  const [subiendo, setSubiendo] = useState(false)
  const [errorImagen, setErrorImagen] = useState<string>()
  // Paletas de las variantes: se dibujan y se suben solas cuando cambian los colores (como el plano compuesto).
  const [paletasEn, setPaletasEn] = useState<Set<string>>() // ranuras paleta.N con imagen; undefined = cargando
  const ranuras = useRef(new Set<string>()) // lo mismo, para la cola de subidas
  const [paletasHechas, setPaletasHechas] = useState<string>() // clave de las paletas ya subidas
  const [vPaleta, setVPaleta] = useState(0)
  const subidas = useRef<(string | undefined)[]>([])
  const cola = useRef(Promise.resolve())
  const [duplicando, setDuplicando] = useState(false)
  const [descargando, setDescargando] = useState(false)
  const [papel, setPapel] = useState<'a4' | 'carta'>('a4')
  const [haciendoPdf, setHaciendoPdf] = useState(false)
  /** Campos cuyo texto puede no caber en su celda del Excel (cabecera x-avisos del export, 3j). */
  const [noCaben, setNoCaben] = useState<string[]>([])
  const rev = useRef(0)
  const ediciones = useRef(0)
  // La ficha más reciente: dos cambios seguidos (o un "Deshacer" segundos después) parten de ella y no de la del render.
  const docRef = useRef<FichaDoc>(undefined)
  useLayoutEffect(() => {
    docRef.current = doc
  }, [doc])

  useEffect(() => {
    api.leer(id).then(
      (f) => {
        rev.current = f.rev
        // Código, hilo y tela complementaria que se deducen del color (también en fichas de antes): se guardan solos.
        const completo = completarVariantes(f.doc)
        setDoc(completo)
        if (completo !== f.doc) setEstado('pendiente')
        ranuras.current = new Set(f.images.filter((s) => s.startsWith('paleta.')))
        setPaletasEn(new Set(ranuras.current))
        const v = Date.now()
        if (f.images.includes('plano')) setBoceto(v)
        if (f.images.includes('plano.base')) setBase({ slot: 'plano.base', v })
        else if (f.images.includes('plano')) setBase({ slot: 'plano', v })
      },
      (e: unknown) => setFalla(e instanceof ApiError && e.status === 404 ? 'noEncontrada' : 'red'),
    )
  }, [id])

  // Autoguardado: un guardado a la vez; si hubo cambios mientras guardaba, vuelve a quedar pendiente.
  useEffect(() => {
    if (!doc || estado !== 'pendiente') return
    const timer = setTimeout(() => {
      const edicion = ediciones.current
      setEstado('guardando')
      api.guardar(id, rev.current, doc).then(
        (r) => {
          rev.current = r.rev
          setEstado(ediciones.current === edicion ? 'guardado' : 'pendiente')
        },
        (e: unknown) => setEstado(e instanceof ApiError && e.status === 409 ? 'conflicto' : 'error'),
      )
    }, 800)
    return () => clearTimeout(timer)
  }, [doc, estado, id])

  // Plano compuesto: cuando cambian los números, las lupas o cuántas especificaciones hay, se rearma el PNG
  // (dibujo base + marcas) y se sube a la ranura 'plano', que es la que va al Excel.
  const clave = doc && JSON.stringify([doc.croquis ?? VACIO, doc.specs.length])
  useEffect(() => {
    if (!doc || !clave || !base) return
    if (compuesto.current === undefined) compuesto.current = clave // al abrir, el plano guardado ya está al día
    if (compuesto.current === clave) return
    const timer = setTimeout(() => {
      compuesto.current = clave
      setComponiendo(true)
      void (async () => {
        const dibujo = await fetch(api.imagenUrl(id, base.slot, base.v)).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('red'))))
        if (base.slot === 'plano') {
          await api.subirImagen(id, 'plano.base', dibujo) // se guarda el dibujo limpio antes de taparlo con marcas
          setBase({ slot: 'plano.base', v: base.v })
        }
        await api.subirImagen(id, 'plano', await componerPlano(dibujo, doc.croquis ?? VACIO, doc.specs.length))
        setBoceto((v) => (v ?? 0) + 1)
      })()
        .catch(() => setErrorImagen('red'))
        .finally(() => setComponiendo(false))
    }, 1200)
    return () => clearTimeout(timer)
  }, [clave, base, doc, id])

  const paletas = doc ? doc.variantes.map((_, i) => paletaDe(doc, i, (k, o) => t(k, o ?? {}))) : []
  const clavePaletas = JSON.stringify(paletas)
  const cargado = paletasEn !== undefined
  useEffect(() => {
    if (!cargado) return
    const lista = JSON.parse(clavePaletas) as ReturnType<typeof paletaDe>[]
    // Al abrir no hay que esperar; después, 1,2 s tras el último cambio. Las subidas van en cola, una a la vez.
    const timer = setTimeout(() => {
      cola.current = cola.current
        .then(async () => {
          for (const [i, p] of lista.entries()) {
            const k = JSON.stringify(p)
            const slot = ranuraPaleta(i)
            const antes = subidas.current[i]
            subidas.current[i] = k
            if (antes === k) continue
            if (antes === undefined && ranuras.current.has(slot) === Boolean(p)) continue // lo guardado ya está al día
            if (p) await api.subirImagen(id, slot, await dibujarPaleta(p))
            else if (ranuras.current.has(slot)) await api.quitarImagen(id, slot)
            if (p) ranuras.current.add(slot)
            else ranuras.current.delete(slot)
            setVPaleta((v) => v + 1)
          }
          setPaletasEn(new Set(ranuras.current))
          setPaletasHechas(clavePaletas)
        })
        .catch(() => {
          subidas.current = []
          setErrorImagen('red')
          setPaletasHechas(clavePaletas) // se puede descargar igual, sin la paleta
        })
    }, subidas.current.length ? 1200 : 0)
    return () => clearTimeout(timer)
  }, [clavePaletas, cargado, id])

  useEffect(() => {
    if (estado === 'guardado') return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [estado])

  if (falla) return <p className="aviso" data-tipo="error" role="alert">{t(`error.${falla}`)}</p>
  if (!doc) return <p role="status">{t('fichas.cargando')}</p>

  /** `campo`: lo editado deja de ser automático (procedencia → usuaria). */
  const cambiar = (fn: (d: FichaDoc) => void, campo?: string) => {
    const d = structuredClone(docRef.current ?? doc)
    fn(d)
    if (campo && d.procedencia?.[campo]) d.procedencia[campo] = 'usuaria'
    ediciones.current++
    const nuevo = completarVariantes(d)
    docRef.current = nuevo
    setDoc(nuevo)
    setEstado((e) => (e === 'guardando' || e === 'conflicto' ? e : 'pendiente'))
  }
  /** Quita algo y ofrece "Deshacer" por unos segundos (UI_AUDIT G-08): `volver` lo repone en la ficha de ese momento. */
  const quitar = (texto: string, fn: (d: FichaDoc) => void, volver: (d: FichaDoc) => void, campo?: string) => {
    cambiar(fn, campo)
    avisar(texto, () => cambiar(volver, campo))
  }

  /** Dibujo nuevo (o ninguno): los números y lupas anteriores ya no corresponden, y el molde del proyecto ya no lo regenera. */
  const marcarPlanoPropio = () =>
    cambiar((d) => {
      if (d.croquis) d.croquis = { ...VACIO }
      if (d.procedencia?.croquis) d.procedencia.croquis = 'usuaria'
    }, 'plano')
  /** Etiqueta de procedencia; lo que propuso la IA se acepta con un clic (o se corrige editándolo). */
  const origen = (campo: string) => <Origen p={doc.procedencia?.[campo]} aceptar={() => cambiar(() => undefined, campo)} />
  const cambiarCroquis = (c: Croquis) => cambiar((d) => void (d.croquis = c), 'croquis')
  const croquis = doc.croquis ?? VACIO
  const marcado = (n: number) => croquis.callouts.some((c) => c.n === n)
  const marcar = (n: number) =>
    cambiarCroquis({ ...croquis, callouts: marcado(n) ? croquis.callouts.filter((c) => c.n !== n) : [...croquis.callouts, { n, x: 0.5, y: 0.5, lx: 0.1, ly: 0.5 }] })

  const subir = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErrorImagen(undefined)
    setSubiendo(true)
    try {
      const blob = await reencodar(file).catch(() => {
        throw new Error('imagen')
      })
      if (blob.size > IMAGE_MAX_BYTES) throw new Error('imagenPesada')
      await api.subirImagen(id, 'plano.base', blob)
      await api.subirImagen(id, 'plano', blob)
      compuesto.current = JSON.stringify([VACIO, doc.specs.length]) // el plano subido ya es el dibujo sin marcas
      marcarPlanoPropio()
      setBoceto((v) => (v ?? 0) + 1) // las imágenes van con no-store: basta con cambiar la versión
      setBase((b) => ({ slot: 'plano.base', v: (b?.v ?? 0) + 1 }))
    } catch (err) {
      setErrorImagen(err instanceof Error && (err.message === 'imagen' || err.message === 'imagenPesada') ? err.message : 'red')
    } finally {
      setSubiendo(false)
    }
  }

  const quitarBoceto = async () => {
    await Promise.all([api.quitarImagen(id, 'plano'), api.quitarImagen(id, 'plano.base')]).then(
      () => {
        setBoceto(undefined)
        setBase(undefined)
        compuesto.current = undefined
        marcarPlanoPropio()
      },
      () => setErrorImagen('red'),
    )
  }

  // Variante: copia guardada (con imágenes) y se abre.
  const duplicar = async () => {
    setDuplicando(true)
    try {
      window.location.hash = `#/fichas/${(await api.duplicar(id)).id}`
    } catch {
      setDuplicando(false)
      setEstado('error')
    }
  }

  const borrar = async () => {
    if (!(await confirmar({ titulo: t('proyecto.borrarTitulo', { numero: doc.meta.ficha || t('fichas.sinNumero') }), texto: t('proyecto.confirmarBorrar'), boton: t('proyecto.borrar') }))) return
    await api.borrar(id).then(() => { window.location.hash = '#/fichas' }, () => setEstado('error'))
  }

  /** Lleva al campo (desde el medidor o la hoja) y lo deja listo para escribir. */
  const ir = (campo: string) => {
    const el = document.getElementById(campo)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    el.focus({ preventScroll: true })
  }
  // El Excel se baja con fetch para leer los avisos; el archivo se entrega con un enlace temporal.
  const descargar = async () => {
    setDescargando(true)
    try {
      const r = await fetch(api.exportUrl(id))
      if (!r.ok) throw new Error(String(r.status))
      setNoCaben((r.headers.get('x-avisos') ?? '').split(',').filter(Boolean))
      const url = URL.createObjectURL(await r.blob())
      const a = Object.assign(document.createElement('a'), { href: url, download: /filename="([^"]+)"/.exec(r.headers.get('content-disposition') ?? '')?.[1] ?? 'ficha.xlsx' })
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch {
      setEstado('error')
    } finally {
      setDescargando(false)
    }
  }
  // PDF (3k): en el navegador, con las imágenes guardadas y la misma foto de precios del Excel.
  const descargarPdf = async () => {
    setHaciendoPdf(true)
    try {
      const [{ pdfFicha, hojasDeFicha }, f, marca] = await Promise.all([import('../ficha/pdfFicha.ts'), api.leer(id), api.marca().catch(() => ({ brand: null }))])
      const v = Date.now()
      const blob = (slot: SlotGuardado) => (f.images.includes(slot) ? fetch(api.imagenUrl(id, slot, v)).then((r) => (r.ok ? r.blob() : undefined)) : undefined)
      const [plano, ...paletas] = await Promise.all([blob('plano'), blob('paleta.0'), blob('paleta.1'), blob('paleta.2')])
      const archivo = await pdfFicha({ doc, plano, paletas, hojas: hojasDeFicha(doc, marca.brand?.costos, new Date().toLocaleDateString('sv')), papel, t: (k) => t(k) })
      const url = URL.createObjectURL(archivo)
      Object.assign(document.createElement('a'), { href: url, download: `ficha-${(doc.meta.ficha || 'sin-numero').normalize('NFD').replace(/[^\w-]+/g, '-').slice(0, 40)}.pdf` }).click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch {
      setEstado('error')
    } finally {
      setHaciendoPdf(false)
    }
  }
  /** Campo del mapping del Excel → id y nombre del campo en el editor. */
  const campo = (f: string): { id: string; nombre: string } => {
    const v = /^variantes\.(\d)\.(base|comp)\.(color|codigo|hilo)$/.exec(f)
    if (v) return { id: `f-var-${v[1]}-${v[2]}-${v[3]}`, nombre: t('editor.campoVariante', { n: Number(v[1]) + 1, rol: t(v[2] === 'base' ? 'editor.telaBase' : 'editor.telaComp'), campo: t(`editor.${v[3]}`) }) }
    if (f === 'curvaColor.color') return { id: 'f-curva-color', nombre: t('editor.curvaColor') }
    const tl = /^tallas\.(\d)\.nombre$/.exec(f)
    if (tl) return { id: `f-talla-${tl[1]}`, nombre: `${t('editor.talla')} ${Number(tl[1]) + 1}` }
    return { id: `f-${f.replace('.', '-')}`, nombre: t(`editor.${f}`) }
  }
  const progreso = avance(doc, boceto !== undefined)
  const faltan = progreso.items.filter((i) => !i.hecho)

  /** Muestra al borde de la celda del código: el color que se reconoció (o el degradado). */
  const muestra = (v: number, rol: 'base' | 'comp') => {
    const x = doc.variantes[v]
    if (!x) return undefined
    const d = rol === 'base' ? degradadoDe(x) : undefined
    const hex = d ? d.map((c) => c.hex) : [hexDe(x[rol])].filter((h): h is string => !!h)
    return hex.length ? ({ '--muestra': `linear-gradient(to bottom, ${[...hex, ...hex].slice(0, Math.max(2, hex.length)).join(', ')})` } as CSSProperties) : undefined
  }
  const tela = (v: number, rol: 'base' | 'comp', k: 'color' | 'codigo' | 'hilo', etiqueta: string) => (
    <input
      id={`f-var-${v}-${rol}-${k}`}
      className={k === 'codigo' && muestra(v, rol) ? 'con-muestra' : undefined}
      style={k === 'codigo' ? muestra(v, rol) : undefined}
      aria-label={`${t('editor.variante', { n: v + 1 })}, ${etiqueta}, ${t(`editor.${k}`)}`}
      value={doc.variantes[v]?.[rol][k] ?? ''}
      maxLength={k === 'codigo' ? 30 : 40}
      onChange={(e) =>
        cambiar((d) => {
          en(d.variantes, v)[rol][k] = e.target.value
          // Lo escrito en esta celda ya no se llena solo.
          d.procedencia = { ...d.procedencia, [claveCelda(v, rol, k)]: 'usuaria' }
        }, 'variantes')
      }
    />
  )

  return (
    <article className="editor">
      <Volver href="#/fichas">{t('editor.volver')}</Volver>
      <div className="encabezado-pagina">
        <h1>{doc.meta.ficha ? t('editor.titulo', { numero: doc.meta.ficha }) : t('editor.tituloNueva')}</h1>
        <p className="estado" role="status" data-estado={estado}>
          {estado !== 'conflicto' && t(`editor.estado.${estado}`)}
        </p>
      </div>
      {estado === 'conflicto' && (
        <p className="aviso" data-tipo="error" role="alert">
          {t('error.conflicto')}{' '}
          <button className="btn-texto" onClick={() => window.location.reload()}>{t('error.recargar')}</button>
        </p>
      )}

      <aside className="editor-lateral" aria-label={t('avance.titulo')}>
        <section className="medidor-ficha" aria-labelledby="h-avance">
          <h2 id="h-avance" className="avance-pct">{t('avance.al', { pct: progreso.pct })}</h2>
          <div className="avance-cinta" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progreso.pct} aria-labelledby="h-avance">
            <span style={{ width: `${progreso.pct}%` }} />
          </div>
          {faltan.length ? (
            <>
              <p className="nota">{t('avance.falta')}</p>
              <ul className="avance-faltan">
                {faltan.map((i) => (
                  <li key={i.clave}>
                    <button type="button" onClick={() => ir(i.ir)}>{i.clave.startsWith('meta.') ? t(`editor.${i.clave}`) : t(`avance.item.${i.clave}`)}</button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="nota">{t('avance.lista')}</p>
          )}
        </section>
        <details className="hoja-plegable" open={window.matchMedia('(min-width: 1200px)').matches}>
          <summary>{t('hoja.ver')}</summary>
          <HojaA4 doc={doc} planoUrl={boceto !== undefined ? api.imagenUrl(id, 'plano', boceto) : undefined} ir={ir} />
        </details>
      </aside>
      {doc.origen && (
        <section className="proyecto-panel" aria-labelledby="h-proyecto">
          <h2 id="h-proyecto">{t('proyecto.titulo')}</h2>
          <p>
            {t('editor.creadaDesde')} <a href={`#/catalogo/${doc.origen.preset}/ficha`}>{doc.origen.nombre}</a>
            {' · '}{t('editor.tallaOrigen', { talla: doc.origen.talla })}
          </p>
          {doc.origen.clienta && doc.origen.medidas && <p>{t('proyecto.para', { nombre: doc.origen.clienta.nombre })}</p>}
          <p className="nota">
            {doc.origen.medidas && `${t('proyecto.aMedida', { count: Object.keys(doc.origen.medidas).length })} `}
            {t('proyecto.opciones', { count: Object.keys(doc.origen.opciones).length })}
          </p>
          <div className="proyecto-acciones">
            <a className="btn-texto" href={`#/fichas/${id}/molde`}>{t('proyecto.ajustar')}</a>
          </div>
        </section>
      )}

      <section aria-labelledby="h-encabezado">
        <h2 id="h-encabezado">{t('editor.encabezado')}</h2>
        <div className="rejilla">
          {META.map((k) => (
            // div y no label: el botón "Aceptar" de la IA no puede ir dentro de la etiqueta del campo.
            <div className="campo" key={k}>
              <span><label htmlFor={`f-meta-${k}`}>{t(`editor.meta.${k}`)}</label> {origen(`meta.${k}`)}</span>
              <input
                id={`f-meta-${k}`}
                type={k === 'fecha' ? 'date' : 'text'}
                value={doc.meta[k]}
                maxLength={k === 'fecha' ? 20 : k === 'ficha' ? 30 : 60}
                onChange={(e) => cambiar((d) => void (d.meta[k] = e.target.value), `meta.${k}`)}
              />
            </div>
          ))}
          <div className="campo ancho">
            <span><label htmlFor="f-meta-descripcion">{t('editor.meta.descripcion')}</label> {origen('meta.descripcion')}</span>
            <textarea id="f-meta-descripcion" value={doc.meta.descripcion} maxLength={700} onChange={(e) => cambiar((d) => void (d.meta.descripcion = e.target.value), 'meta.descripcion')} />
          </div>
        </div>
      </section>

      <div className="dos-columnas">
        <section aria-labelledby="h-tallas">
          <h2 id="h-tallas">{t('editor.tallas')} {origen('tallas')}</h2>
          <table className="tabla">
            <thead>
              <tr><th scope="col">{t('editor.talla')}</th><th scope="col">{t('editor.cantidad')}</th><th><span className="visualmente-oculto">—</span></th></tr>
            </thead>
            <tbody>
              {doc.tallas.map((talla, i) => (
                <tr key={i}>
                  <td>
                    <input id={`f-talla-${i}`} aria-label={`${t('editor.talla')} ${i + 1}`} value={talla.nombre} maxLength={12} onChange={(e) => cambiar((d) => void (en(d.tallas, i).nombre = e.target.value), 'tallas')} />
                  </td>
                  <td>
                    <input
                      id={`f-cant-${i}`}
                      aria-label={`${t('editor.cantidad')} ${talla.nombre || i + 1}`}
                      inputMode="numeric"
                      value={talla.cantidad ?? ''}
                      onChange={(e) => cambiar((d) => void (en(d.tallas, i).cantidad = aNumero(e.target.value)))}
                    />
                  </td>
                  <td>
                    <button className="btn-icono" data-variante="quitar" aria-label={t('editor.quitarTalla', { n: talla.nombre || i + 1 })} onClick={() => quitar(t('editor.tallaQuitada', { n: talla.nombre || i + 1 }), (d) => void d.tallas.splice(i, 1), (d) => void d.tallas.splice(i, 0, talla), 'tallas')}>×</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {doc.tallas.length < 7 ? (
            <button className="btn-texto" onClick={() => cambiar((d) => void d.tallas.push({ nombre: '', cantidad: null }), 'tallas')}>{t('editor.agregarTalla')}</button>
          ) : (
            <p className="nota">{t('editor.maxTallas')}</p>
          )}
        </section>

        <section aria-labelledby="h-color">
          <h2 id="h-color">{t('editor.curvaColor')}</h2>
          <div className="rejilla">
            <label className="campo">
              <span>{t('editor.color')}</span>
              <input id="f-curva-color" value={doc.curvaColor.color} maxLength={40} onChange={(e) => cambiar((d) => void (d.curvaColor.color = e.target.value))} />
            </label>
            <label className="campo">
              <span>{t('editor.cantidad')}</span>
              <input className="medida" inputMode="numeric" value={doc.curvaColor.cantidad ?? ''} onChange={(e) => cambiar((d) => void (d.curvaColor.cantidad = aNumero(e.target.value)))} />
            </label>
          </div>
        </section>
      </div>

      <section aria-labelledby="h-variantes">
        <h2 id="h-variantes">{t('editor.variantes')} {origen('variantes')}</h2>
        <p className="nota">{t('editor.variantesSolas')}</p>
        <div className="variantes">
          {doc.variantes.map((variante, v) => (
            <div className="variante" key={v}>
            {paletasEn?.has(`paleta.${v}`) && paletas[v] && (
              <img className="paleta-variante" src={api.imagenUrl(id, ranuraPaleta(v), vPaleta)} alt={t('editor.paletaAlt', { n: v + 1, colores: paletas[v].muestras.map((m) => `${m.nombre} ${m.hex}`).join(', ') })} />
            )}
            <table className="tabla" data-densidad="densa">
              <caption>{t('editor.variante', { n: v + 1 })}</caption>
              <thead>
                <tr>
                  <th scope="col"><span className="visualmente-oculto">{t('editor.tela')}</span></th>
                  <th scope="col">{t('editor.color')}</th>
                  <th scope="col">{t('editor.codigo')}</th>
                  <th scope="col">{t('editor.hilo')}</th>
                </tr>
              </thead>
              <tbody>
                {(['base', 'comp'] as const).map((rol) => {
                  const etiqueta = t(rol === 'base' ? 'editor.telaBase' : 'editor.telaComp')
                  return (
                    <tr key={rol}>
                      <th scope="row">{etiqueta}</th>
                      <td>{tela(v, rol, 'color', etiqueta)}</td>
                      <td>{tela(v, rol, 'codigo', etiqueta)}</td>
                      <td>{tela(v, rol, 'hilo', etiqueta)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <Degradado v={v} variante={variante} cambiar={cambiar} />
            </div>
          ))}
        </div>
      </section>

      <section className="plano-editor" aria-labelledby="h-plano">
        <h2 id="h-plano">{t('editor.boceto')} {origen('plano')}</h2>
        <div className="plano-rejilla">
          <div className="plano-lienzo">
            {base ? (
              <Suspense fallback={<p role="status">{t('fichas.cargando')}</p>}>
                <CompositorPlano src={api.imagenUrl(id, base.slot, base.v)} croquis={croquis} specs={doc.specs} cambiar={cambiarCroquis} />
              </Suspense>
            ) : (
              <p className="plano-vacio">{t('editor.bocetoAyuda')}</p>
            )}
            <div className="acciones">
              <label className="btn-texto">
                {subiendo ? t('editor.subiendo') : t(boceto === undefined ? 'editor.subirBoceto' : 'editor.cambiarBoceto')}
                <input id="f-plano" className="visualmente-oculto" type="file" accept="image/*" disabled={subiendo} onChange={(e) => void subir(e)} />
              </label>
              {boceto !== undefined && <button className="btn-texto" onClick={() => void quitarBoceto()}>{t('editor.quitarBoceto')}</button>}
              <span className="nota" role="status">{componiendo ? t('plano.actualizando') : ''}</span>
            </div>
            {errorImagen && <p className="aviso" data-tipo="error" role="alert">{t(`error.${errorImagen}`)}</p>}
          </div>

          <div className="plano-specs" aria-labelledby="h-specs">
            <h3 id="h-specs">{t('editor.specs')} {origen('specs')}</h3>
            {base && <p className="nota">{t('plano.ayudaNumeros')}</p>}
            <ol className="specs-lista">
              {doc.specs.map((s, i) => (
                <li className="spec" key={i}>
                  <button type="button" className="spec-n" aria-pressed={marcado(i + 1)} disabled={!base}
                    aria-label={t(marcado(i + 1) ? 'plano.quitarNumero' : 'plano.ponerNumero', { n: i + 1 })} onClick={() => marcar(i + 1)}>
                    {i + 1}
                  </button>
                  <label className="campo">
                    <span>{t('editor.specLabel')}</span>
                    <input id={`f-spec-${i}`} value={s.label} maxLength={40} onChange={(e) => cambiar((d) => void (en(d.specs, i).label = e.target.value), 'specs')} />
                  </label>
                  <label className="campo">
                    <span>{t('editor.specText')}</span>
                    <input value={s.text} maxLength={300} onChange={(e) => cambiar((d) => void (en(d.specs, i).text = e.target.value), 'specs')} />
                  </label>
                  <button className="btn-icono" data-variante="quitar" aria-label={t('editor.quitarSpec', { n: i + 1 })} onClick={() => quitar(t('editor.specQuitada', { n: s.label || i + 1 }), (d) => {
                    d.specs.splice(i, 1)
                    // Los números que siguen bajan uno, como la lista.
                    if (d.croquis) d.croquis.callouts = d.croquis.callouts.filter((c) => c.n !== i + 1).map((c) => (c.n > i + 1 ? { ...c, n: c.n - 1 } : c))
                  }, (d) => {
                    d.specs.splice(i, 0, s)
                    if (doc.croquis) d.croquis = structuredClone(doc.croquis)
                  }, 'specs')}>×</button>
                </li>
              ))}
            </ol>
            {doc.specs.length < 12 && (
              <button className="btn-texto" onClick={() => cambiar((d) => void d.specs.push({ label: '', text: '' }), 'specs')}>{t('editor.agregarSpec')}</button>
            )}
          </div>
        </div>
      </section>

      {(doc.corte ?? doc.puntosMedida) && (
        <section className="ficha-molde" aria-labelledby="h-molde">
          <h2 id="h-molde">{t('editor.desdeMolde')}</h2>
          <p className="nota">{t('editor.desdeMoldeNota')}</p>
          <Tablas d={{ corte: doc.corte, puntosMedida: doc.puntosMedida }} talla={doc.origen?.talla ?? 'M'} />
        </section>
      )}

      <Suspense fallback={<p role="status">{t('hojas.preparando')}</p>}>
        <HojasFicha doc={doc} cambiar={cambiar} />
      </Suspense>
      <Suspense fallback={null}>
        <Compartir doc={doc} id={id} papel={papel} />
      </Suspense>

      <div className="proyecto-acciones">
        <button type="button" className="btn-texto" disabled={duplicando || estado !== 'guardado'} onClick={() => void duplicar()}>
          {duplicando ? t('proyecto.duplicando') : t('proyecto.duplicar')}
        </button>
        <button type="button" className="btn-texto" data-variante="peligro" onClick={() => void borrar()}>{t('proyecto.borrar')}</button>
      </div>

      <footer className="exportar">
        <div className="exportar-fila">
          <button type="button" className="btn-etiqueta" disabled={estado !== 'guardado' || descargando || paletasHechas !== clavePaletas} onClick={() => void descargar()}>
            {descargando ? t('editor.exportando') : t('editor.exportar')}
          </button>
        </div>
        <div className="exportar-fila">
          <fieldset className="segmentado">
            <legend className="visualmente-oculto">{t('editor.pdfPapel')}</legend>
            {(['a4', 'carta'] as const).map((p) => (
              <label key={p}>
                <input type="radio" name="papel-pdf" checked={papel === p} onChange={() => setPapel(p)} />
                <span>{t(`editor.papel.${p}`)}</span>
              </label>
            ))}
          </fieldset>
          <button type="button" className="btn-etiqueta" disabled={estado !== 'guardado' || haciendoPdf || paletasHechas !== clavePaletas} onClick={() => void descargarPdf()}>
            {haciendoPdf ? t('editor.haciendoPdf') : t('editor.pdf')}
          </button>
        </div>
        <p className="nota">{t('editor.exportarAyuda')}</p>
        {noCaben.length > 0 && (
          <div className="aviso" role="status">
            <p>{t('editor.noCabe')}</p>
            <ul>
              {noCaben.map((f) => (
                <li key={f}><button type="button" className="btn-texto" onClick={() => ir(campo(f).id)}>{campo(f).nombre}</button></li>
              ))}
            </ul>
          </div>
        )}
        {doc.specs.some((s) => s.label.trim() || s.text.trim()) && <p className="aviso">{t('export:notice.sheetsTextboxSinPdf')}</p>}
      </footer>
    </article>
  )
}
