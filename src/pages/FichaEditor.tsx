// Editor de la ficha (Formato Taller): autoguardado con control de rev, boceto y descarga del xlsx.
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import { IMAGE_MAX_BYTES } from '../../shared/limits.ts'
import { ApiError, api } from '../lib/api.ts'
import { reencodar } from '../lib/imagen.ts'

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
  const [boceto, setBoceto] = useState<number>() // versión de la imagen para el src; undefined = sin boceto
  const [subiendo, setSubiendo] = useState(false)
  const [errorImagen, setErrorImagen] = useState<string>()
  const rev = useRef(0)
  const ediciones = useRef(0)

  useEffect(() => {
    api.leer(id).then(
      (f) => {
        rev.current = f.rev
        setDoc(f.doc)
        if (f.images.includes('plano')) setBoceto(Date.now())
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

  useEffect(() => {
    if (estado === 'guardado') return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [estado])

  if (falla) return <p className="aviso" data-tipo="error" role="alert">{t(`error.${falla}`)}</p>
  if (!doc) return <p role="status">{t('fichas.cargando')}</p>

  const cambiar = (fn: (d: FichaDoc) => void) => {
    const d = structuredClone(doc)
    fn(d)
    ediciones.current++
    setDoc(d)
    setEstado((e) => (e === 'guardando' || e === 'conflicto' ? e : 'pendiente'))
  }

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
      await api.subirImagen(id, 'plano', blob)
      setBoceto(Date.now())
    } catch (err) {
      setErrorImagen(err instanceof Error && (err.message === 'imagen' || err.message === 'imagenPesada') ? err.message : 'red')
    } finally {
      setSubiendo(false)
    }
  }

  const quitarBoceto = async () => {
    await api.quitarImagen(id, 'plano').then(() => setBoceto(undefined), () => setErrorImagen('red'))
  }

  const tela = (v: number, rol: 'base' | 'comp', k: 'color' | 'codigo' | 'hilo', etiqueta: string) => (
    <input
      aria-label={`${t('editor.variante', { n: v + 1 })}, ${etiqueta}, ${t(`editor.${k}`)}`}
      value={doc.variantes[v]?.[rol][k] ?? ''}
      maxLength={k === 'codigo' ? 30 : 40}
      onChange={(e) => cambiar((d) => void (en(d.variantes, v)[rol][k] = e.target.value))}
    />
  )

  return (
    <article className="editor">
      <a className="btn-texto volver" href="#/fichas">{t('editor.volver')}</a>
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

      <section aria-labelledby="h-encabezado">
        <h2 id="h-encabezado">{t('editor.encabezado')}</h2>
        <div className="rejilla">
          {META.map((k) => (
            <label className="campo" key={k}>
              <span>{t(`editor.meta.${k}`)}</span>
              <input
                type={k === 'fecha' ? 'date' : 'text'}
                value={doc.meta[k]}
                maxLength={k === 'fecha' ? 20 : k === 'ficha' ? 30 : 60}
                onChange={(e) => cambiar((d) => void (d.meta[k] = e.target.value))}
              />
            </label>
          ))}
          <label className="campo ancho">
            <span>{t('editor.meta.descripcion')}</span>
            <textarea value={doc.meta.descripcion} maxLength={700} onChange={(e) => cambiar((d) => void (d.meta.descripcion = e.target.value))} />
          </label>
        </div>
      </section>

      <div className="dos-columnas">
        <section aria-labelledby="h-tallas">
          <h2 id="h-tallas">{t('editor.tallas')}</h2>
          <table className="tabla">
            <thead>
              <tr><th scope="col">{t('editor.talla')}</th><th scope="col">{t('editor.cantidad')}</th><th><span className="visualmente-oculto">—</span></th></tr>
            </thead>
            <tbody>
              {doc.tallas.map((talla, i) => (
                <tr key={i}>
                  <td>
                    <input aria-label={`${t('editor.talla')} ${i + 1}`} value={talla.nombre} maxLength={12} onChange={(e) => cambiar((d) => void (en(d.tallas, i).nombre = e.target.value))} />
                  </td>
                  <td>
                    <input
                      aria-label={`${t('editor.cantidad')} ${talla.nombre || i + 1}`}
                      inputMode="numeric"
                      value={talla.cantidad ?? ''}
                      onChange={(e) => cambiar((d) => void (en(d.tallas, i).cantidad = aNumero(e.target.value)))}
                    />
                  </td>
                  <td>
                    <button className="btn-texto" aria-label={t('editor.quitarTalla', { n: talla.nombre || i + 1 })} onClick={() => cambiar((d) => void d.tallas.splice(i, 1))}>×</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {doc.tallas.length < 7 ? (
            <button className="btn-texto" onClick={() => cambiar((d) => void d.tallas.push({ nombre: '', cantidad: null }))}>{t('editor.agregarTalla')}</button>
          ) : (
            <p className="nota">{t('editor.maxTallas')}</p>
          )}
        </section>

        <section aria-labelledby="h-color">
          <h2 id="h-color">{t('editor.curvaColor')}</h2>
          <div className="rejilla">
            <label className="campo">
              <span>{t('editor.color')}</span>
              <input value={doc.curvaColor.color} maxLength={40} onChange={(e) => cambiar((d) => void (d.curvaColor.color = e.target.value))} />
            </label>
            <label className="campo">
              <span>{t('editor.cantidad')}</span>
              <input className="medida" inputMode="numeric" value={doc.curvaColor.cantidad ?? ''} onChange={(e) => cambiar((d) => void (d.curvaColor.cantidad = aNumero(e.target.value)))} />
            </label>
          </div>
        </section>
      </div>

      <section aria-labelledby="h-variantes">
        <h2 id="h-variantes">{t('editor.variantes')}</h2>
        <div className="variantes">
          {doc.variantes.map((_, v) => (
            <table className="tabla" data-densidad="densa" key={v}>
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
          ))}
        </div>
      </section>

      <div className="dos-columnas">
        <section aria-labelledby="h-boceto">
          <h2 id="h-boceto">{t('editor.boceto')}</h2>
          {boceto !== undefined && <img className="boceto" src={api.imagenUrl(id, 'plano', boceto)} alt={t('editor.bocetoAlt')} />}
          <p className="nota">{t('editor.bocetoAyuda')}</p>
          <div className="acciones">
            <label className="btn-etiqueta" data-variante="kraft">
              {subiendo ? t('editor.subiendo') : t(boceto === undefined ? 'editor.subirBoceto' : 'editor.cambiarBoceto')}
              <input className="visualmente-oculto" type="file" accept="image/*" disabled={subiendo} onChange={(e) => void subir(e)} />
            </label>
            {boceto !== undefined && <button className="btn-texto" onClick={() => void quitarBoceto()}>{t('editor.quitarBoceto')}</button>}
          </div>
          {errorImagen && <p className="aviso" data-tipo="error" role="alert">{t(`error.${errorImagen}`)}</p>}
        </section>

        <section aria-labelledby="h-specs">
          <h2 id="h-specs">{t('editor.specs')}</h2>
          {doc.specs.map((s, i) => (
            <div className="spec" key={i}>
              <label className="campo">
                <span>{t('editor.specLabel')}</span>
                <input value={s.label} maxLength={40} onChange={(e) => cambiar((d) => void (en(d.specs, i).label = e.target.value))} />
              </label>
              <label className="campo">
                <span>{t('editor.specText')}</span>
                <input value={s.text} maxLength={300} onChange={(e) => cambiar((d) => void (en(d.specs, i).text = e.target.value))} />
              </label>
              <button className="btn-texto" aria-label={t('editor.quitarSpec', { n: i + 1 })} onClick={() => cambiar((d) => void d.specs.splice(i, 1))}>×</button>
            </div>
          ))}
          {doc.specs.length < 12 && (
            <button className="btn-texto" onClick={() => cambiar((d) => void d.specs.push({ label: '', text: '' }))}>{t('editor.agregarSpec')}</button>
          )}
        </section>
      </div>

      <footer className="exportar">
        {estado === 'guardado' ? (
          <a className="btn-etiqueta" href={api.exportUrl(id)} download>{t('editor.exportar')}</a>
        ) : (
          <button className="btn-etiqueta" disabled>{t('editor.exportar')}</button>
        )}
        <p className="nota">{t('editor.exportarAyuda')}</p>
        {doc.specs.some((s) => s.label.trim() || s.text.trim()) && <p className="aviso">{t('export:notice.sheetsTextboxSinPdf')}</p>}
      </footer>
    </article>
  )
}
