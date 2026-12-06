// Revisión de las plantillas con una modista (3l): qué mirar, qué prendas imprimir y el PDF con la columna
// "Corrección" en blanco. No pide sesión: las plantillas son datos del catálogo.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PLANTILLAS } from '../catalog/plantillas.ts'
import { guiaRevision, hojasRevision } from '../ficha/revision.ts'

const ORDEN = [...PLANTILLAS].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

export default function Revision() {
  const { t } = useTranslation()
  const [elegidas, setElegidas] = useState(() => new Set(ORDEN.map((p) => p.id)))
  const [papel, setPapel] = useState<'a4' | 'carta'>('a4')
  const [haciendo, setHaciendo] = useState(false)
  const [error, setError] = useState(false)
  const porRevisar = ORDEN.filter((p) => !p.revisado).length

  const descargar = async () => {
    setHaciendo(true)
    setError(false)
    try {
      const { pdfFicha } = await import('../ficha/pdfFicha.ts')
      const archivo = await pdfFicha({ paletas: [], hojas: hojasRevision(ORDEN.filter((p) => elegidas.has(p.id))), papel, t: (k) => t(k), pie: t('revision.pie') })
      const url = URL.createObjectURL(archivo)
      Object.assign(document.createElement('a'), { href: url, download: 'revision-plantillas.pdf' }).click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch {
      setError(true)
    } finally {
      setHaciendo(false)
    }
  }
  const cambiar = (id: string, si: boolean) =>
    setElegidas((s) => {
      const n = new Set(s)
      if (si) n.add(id)
      else n.delete(id)
      return n
    })

  return (
    <article className="revision">
      <h1>{t('revision.titulo')}</h1>
      <p>{t('revision.intro', { n: ORDEN.length, pendientes: porRevisar })}</p>
      <dl className="revision-guia">
        {(guiaRevision(ORDEN.length).meta ?? []).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <fieldset className="revision-prendas">
        <legend>{t('revision.prendas')}</legend>
        {ORDEN.map((p) => (
          <label key={p.id} className="casilla">
            <input type="checkbox" checked={elegidas.has(p.id)} onChange={(e) => cambiar(p.id, e.target.checked)} />
            <span>{p.nombre}</span>
            <small className="procedencia">{t(p.revisado ? 'revision.revisada' : 'revision.porRevisar')}</small>
          </label>
        ))}
      </fieldset>

      <div className="exportar-fila">
        <fieldset className="segmentado">
          <legend className="visualmente-oculto">{t('editor.pdfPapel')}</legend>
          {(['a4', 'carta'] as const).map((p) => (
            <label key={p}>
              <input type="radio" name="papel-revision" checked={papel === p} onChange={() => setPapel(p)} />
              <span>{t(`editor.papel.${p}`)}</span>
            </label>
          ))}
        </fieldset>
        <button type="button" className="btn-etiqueta" disabled={haciendo || elegidas.size === 0} onClick={() => void descargar()}>
          {haciendo ? t('editor.haciendoPdf') : t('revision.descargar', { count: elegidas.size })}
        </button>
      </div>
      {error && <p className="aviso" role="alert">{t('revision.error')}</p>}
    </article>
  )
}
