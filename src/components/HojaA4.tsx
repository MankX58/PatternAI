// Vista previa de la hoja (3c): el formato del taller (A1:L18, A4 vertical) en pequeño, con lo que va escrito.
// En pequeño es un solo botón (UI_AUDIT G-03): abre la hoja en grande, donde cada zona es un botón de 44 px que
// lleva a su campo; las vacías se ven punteadas y dicen "vacío". Es una guía, no el Excel exacto.
import { useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'

interface Props {
  doc: FichaDoc
  planoUrl?: string
  ir: (id: string) => void
}

export default function HojaA4({ doc, planoUrl, ir }: Props) {
  const { t } = useTranslation()
  const dialogo = useRef<HTMLDialogElement>(null)
  const irA = (id: string) => {
    dialogo.current?.close()
    ir(id)
  }
  return (
    <>
      <button type="button" className="hoja-abrir" onClick={() => dialogo.current?.showModal()}>
        <span className="visualmente-oculto">{t('hoja.abrir')}</span>
        <Hoja doc={doc} planoUrl={planoUrl} />
      </button>
      <dialog ref={dialogo} className="hoja-grande" aria-labelledby="hoja-grande-titulo">
        <div className="hoja-grande-cabeza">
          <h2 id="hoja-grande-titulo">{t('hoja.titulo')}</h2>
          <button type="button" className="btn-texto" onClick={() => dialogo.current?.close()}>{t('hoja.cerrar')}</button>
        </div>
        <p className="nota">{t('hoja.nota')}</p>
        <Hoja doc={doc} planoUrl={planoUrl} ir={irA} />
      </dialog>
    </>
  )
}

/** La hoja: con `ir`, cada zona es un botón con su nombre a la vista; sin `ir`, un dibujo que se oculta al lector. */
function Hoja({ doc, planoUrl, ir }: { doc: FichaDoc; planoUrl?: string; ir?: (id: string) => void }) {
  const { t } = useTranslation()
  const m = doc.meta
  const caja = (id: string, clase: string, vacia: boolean, hijos: ReactNode) =>
    ir ? (
      <button key={id} type="button" className={`hoja-zona ${clase}`} data-vacia={vacia || undefined} onClick={() => ir(id)}>{hijos}</button>
    ) : (
      <span key={id} className={`hoja-zona ${clase}`} data-vacia={vacia || undefined}>{hijos}</span>
    )
  const vacio = ir && <span className="hoja-vacio">{t('hoja.vacio')}</span>
  const zona = (id: string, etiqueta: string, valor: string, clase = '') =>
    caja(id, clase, !valor.trim(), <><b>{etiqueta}</b> {valor.trim() || vacio}</>)
  const specs = doc.specs.filter((s) => s.label.trim() || s.text.trim())
  const conCantidad = doc.tallas.some((x) => x.cantidad !== null)
  return (
    <div className="hoja-a4" aria-hidden={!ir || undefined}>
      <div className="hoja-titulo">{t('hoja.encabezado')}</div>
      {zona('f-meta-fecha', t('hoja.fecha'), m.fecha, 'c4')}
      {zona('f-meta-responsable', t('hoja.responsable'), m.responsable, 'c6')}
      {zona('f-meta-ficha', t('hoja.ficha'), m.ficha, 'c2')}
      {zona('f-meta-marca', t('hoja.marca'), m.marca, 'c6')}
      {zona('f-meta-linea', t('hoja.linea'), m.linea, 'c6')}
      {zona('f-meta-coleccion', t('hoja.coleccion'), m.coleccion, 'c6')}
      {zona('f-meta-tipoPrenda', t('hoja.tipo'), m.tipoPrenda, 'c6')}
      {zona('f-meta-descripcion', t('hoja.descripcion'), m.descripcion, 'c12 hoja-desc')}
      <div className="hoja-titulo">{t('hoja.planos')}</div>
      {caja('f-spec-0', 'c4 hoja-specs', !specs.length, (
        <>
          {ir && <b>{t('hoja.irSpecs', { count: specs.length })}</b>}
          {specs.map((s, i) => <span key={i}><b>{s.label}:</b> {s.text}</span>)}
          {!specs.length && vacio}
        </>
      ))}
      {caja('f-plano', 'c8 hoja-plano', !planoUrl, (
        <>
          {ir && <b>{t('hoja.irPlano')}</b>}
          {planoUrl ? <img src={planoUrl} alt="" /> : vacio}
        </>
      ))}
      {caja('f-cant-0', 'c8 hoja-tallas', !conCantidad, (
        <>
          {ir && <b>{t('hoja.irTallas')}</b>}
          {doc.tallas.map((x, i) => <span key={i}><b>{x.nombre || '·'}</b>{x.cantidad ?? ''}</span>)}
        </>
      ))}
      {zona('f-curva-color', t('hoja.color'), doc.curvaColor.color, 'c4')}
      <div className="hoja-titulo">{t('hoja.variantes')}</div>
      {doc.variantes.map((v, i) => zona(`f-var-${i}-base-color`, `${i + 1}`, [v.base.color, v.comp.color].filter(Boolean).join(' / '), 'c4 hoja-variante'))}
    </div>
  )
}
