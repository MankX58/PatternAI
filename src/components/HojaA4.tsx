// Vista previa de la hoja (3c): el formato del taller (A1:L18, A4 vertical) en pequeño, con lo que va escrito.
// Cada zona es un botón que lleva a su campo; las vacías se ven punteadas. Es una guía, no el Excel exacto.
import { useTranslation } from 'react-i18next'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'

interface Props {
  doc: FichaDoc
  planoUrl?: string
  ir: (id: string) => void
}

export default function HojaA4({ doc, planoUrl, ir }: Props) {
  const { t } = useTranslation()
  const m = doc.meta
  const zona = (id: string, etiqueta: string, valor: string, clase = '') => (
    <button key={id} type="button" className={`hoja-zona ${clase}`} data-vacia={!valor.trim() || undefined} onClick={() => ir(id)} aria-label={`${etiqueta}: ${valor.trim() || t('hoja.vacio')}`}>
      <b>{etiqueta}</b> {valor}
    </button>
  )
  const specs = doc.specs.filter((s) => s.label.trim() || s.text.trim())
  return (
    <div className="hoja-a4" role="group" aria-label={t('hoja.titulo')}>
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
      <button type="button" className="hoja-zona c4 hoja-specs" data-vacia={!specs.length || undefined} onClick={() => ir('f-spec-0')} aria-label={t('hoja.irSpecs', { count: specs.length })}>
        {specs.map((s, i) => <span key={i}><b>{s.label}:</b> {s.text}</span>)}
      </button>
      <button type="button" className="hoja-zona c8 hoja-plano" data-vacia={!planoUrl || undefined} onClick={() => ir('f-plano')} aria-label={t('hoja.irPlano')}>
        {planoUrl && <img src={planoUrl} alt="" />}
      </button>
      <button type="button" className="hoja-zona c8 hoja-tallas" data-vacia={!doc.tallas.some((x) => x.cantidad !== null) || undefined} onClick={() => ir('f-cant-0')} aria-label={t('hoja.irTallas')}>
        {doc.tallas.map((x, i) => <span key={i}><b>{x.nombre || '·'}</b>{x.cantidad ?? ''}</span>)}
      </button>
      {zona('f-curva-color', t('hoja.color'), doc.curvaColor.color, 'c4')}
      <div className="hoja-titulo">{t('hoja.variantes')}</div>
      {doc.variantes.map((v, i) => zona(`f-var-${i}-base-color`, `${i + 1}`, [v.base.color, v.comp.color].filter(Boolean).join(' / '), 'c4 hoja-variante'))}
    </div>
  )
}
