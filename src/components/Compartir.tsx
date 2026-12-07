// Cotizar y compartir (4f): cotización para la clienta, lista de compras por proveedor y orden de corte para el
// satélite. PDF en el navegador y enlaces de WhatsApp con el texto listo: la app no envía nada.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import presetsJson from '../catalog/presets.json'
import type { Preset } from '../catalog/buscar.ts'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import { useTaller } from '../clientas/taller.ts'
import { escandallo } from '../costos/escandallo.ts'
import { cantidadTexto, cotizacion, enlaceWhatsApp, listaCompras, ordenCorte, plata, prendasDe, textoCompras, textoCotizacion, textoOrden } from '../ficha/compartir.ts'
import type { PapelFicha } from '../ficha/pdfFicha.ts'
import { tallasDeFicha } from '../ficha/tizadaFicha.ts'
import { api } from '../lib/api.ts'
import { svgAPng } from '../lib/imagen.ts'
import { tallasDe } from '../molde/tallas.ts'
import { svgTizada } from '../molde/tizada.ts'
import { useTizada } from '../molde/useMolde.ts'
import { teclasPestanas } from '../lib/pestanas.ts'
import { avisar } from '../lib/avisos.ts'

const presets = presetsJson as Preset[]
const PESTANAS = ['cotizacion', 'compras', 'orden'] as const
const fecha = (dias = 0) => new Date(Date.now() + dias * 864e5).toLocaleDateString('sv')
const archivo = (s: string) => s.normalize('NFD').replace(/[^\w-]+/g, '-').slice(0, 40)

function bajar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: nombre }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** El plano compuesto de la ficha, si tiene. */
async function planoDe(id: string): Promise<Blob | undefined> {
  const f = await api.leer(id)
  if (!f.images.includes('plano')) return undefined
  const r = await fetch(api.imagenUrl(id, 'plano', Date.now()))
  return r.ok ? r.blob() : undefined
}

const WhatsApp = ({ texto, children }: { texto: string; children: string }) => (
  <a className="btn-texto" href={enlaceWhatsApp(texto)} target="_blank" rel="noopener noreferrer">{children}</a>
)

/** Pesos con separador de miles fuera del campo ("$ 52.000"); mientras se escribe, solo las cifras (UI_AUDIT P-01). */
function CampoDinero({ id, etiqueta, valor, poner }: { id: string; etiqueta: string; valor: number; poner: (n: number) => void }) {
  const [foco, setFoco] = useState(false)
  return (
    <label className="campo" htmlFor={id}>
      <span>{etiqueta}</span>
      <input id={id} className="medida" inputMode="numeric" value={!valor ? '' : foco ? String(Math.round(valor)) : plata(valor)}
        onFocus={() => setFoco(true)} onBlur={() => setFoco(false)} onChange={(ev) => poner(Number(ev.target.value.replace(/\D/g, '')) || 0)} />
    </label>
  )
}

export default function Compartir({ doc, id, papel }: { doc: FichaDoc; id: string; papel: PapelFicha }) {
  const { t } = useTranslation()
  const tt = (k: string, o?: Record<string, unknown>) => t(k, o ?? {})
  const [pestana, setPestana] = useState<(typeof PESTANAS)[number]>('cotizacion')
  const [haciendo, setHaciendo] = useState<'' | 'cotizacion' | 'orden' | 'error'>('')
  const e = doc.costeo && escandallo(doc, doc.costeo)
  const prendas = prendasDe(doc)
  const aMedida = Boolean(doc.origen?.medidas && Object.keys(doc.origen.medidas).length)

  // Cotización: precio del escandallo (detal o mayorista, con o sin IVA) o uno propio; abono por defecto la mitad.
  const [para, setPara] = useState(doc.origen?.clienta?.nombre ?? '')
  const [tipoElegido, setTipo] = useState<'detal' | 'mayorista' | 'otro'>()
  const [propio, setPropio] = useState(0)
  const [conIva, setConIva] = useState(true)
  const [cantidad, setCantidad] = useState(aMedida ? 1 : prendas)
  const [abono, setAbono] = useState<number>()
  const [entrega, setEntrega] = useState(fecha(15))
  const precios = e?.costo ? { detal: conIva ? e.precio.detalIva : e.precio.detal, mayorista: conIva ? e.precio.mayoristaIva : e.precio.mayorista } : undefined
  const tipo = tipoElegido ?? (precios ? 'detal' : 'otro')
  const unitario = tipo === 'otro' || !precios ? propio : precios[tipo]
  const total = Math.round(unitario) * Math.max(1, cantidad)
  const cot = cotizacion(doc, { para, unitario, cantidad, abono: abono ?? Math.round(total / 2 / 1000) * 1000, entrega, conIva, hoy: fecha() })

  // Orden de corte: la tizada de una prenda de cada talla, si el diseño tiene molde (solo se arma en esa pestaña).
  const taller = useTaller()
  const preset = presets.find((p) => p.slug === doc.origen?.preset && p.molde)
  const curva = preset && tallasDeFicha(doc, preset.publico, t('molde.aMedida'), tallasDe(taller.tabla))
  const anchoCm = doc.consumo?.[0]?.anchoCm ?? 150
  const pedido = pestana === 'orden' && preset && curva?.tallas.length
    ? { tallas: curva.tallas, opciones: { anchoMm: anchoCm * 10, doblada: false, unSentido: false }, ...(doc.origen?.ajustes?.length && { ajustesMolde: doc.origen.ajustes }) }
    : undefined
  const { cargando, tizada } = useTizada(preset?.slug ?? '', pedido)

  const pdfCotizacion = async () => {
    setHaciendo('cotizacion')
    try {
      const [{ pdfCotizacion: dibujar }, plano] = await Promise.all([import('../ficha/pdfCotizacion.ts'), planoDe(id)])
      bajar(await dibujar(cot, plano, papel, (k) => t(k)), `cotizacion-${archivo(doc.meta.ficha || 'ficha')}.pdf`)
      setHaciendo('')
    } catch {
      setHaciendo('error')
    }
  }
  const pdfOrden = async () => {
    setHaciendo('orden')
    try {
      const { pdfFicha } = await import('../ficha/pdfFicha.ts')
      const tz = tizada && { largoM: tizada.largoMm / 1000, anchoCm, prendas: tizada.prendas, aprovechamiento: tizada.aprovechamiento, material: tizada.material }
      const hoja = ordenCorte(doc, { entrega, hoy: fecha(), ...(tz && { tizada: tz }) })
      const anexos = tizada ? [{ titulo: t('compartir.pdf.tizada'), imagen: await svgAPng(svgTizada(tizada, { doblez: t('tizada.doblez'), orillo: t('tizada.orillo'), titulo: t('tizada.tituloSvg', { nombre: doc.origen?.nombre ?? '' }) }), 3000) }] : []
      bajar(await pdfFicha({ hojas: [hoja], anexos, paletas: [], papel, t: (k) => t(k), pie: `${t('compartir.orden')} ${doc.meta.ficha}` }), `orden-de-corte-${archivo(doc.meta.ficha || 'ficha')}.pdf`)
      setHaciendo('')
    } catch {
      setHaciendo('error')
    }
  }

  const cotizar = (
    <>
      <div className="rejilla-campos">
        <label className="campo" htmlFor="cot-para">
          <span>{t('compartir.para')}</span>
          <input id="cot-para" maxLength={80} value={para} onChange={(ev) => setPara(ev.target.value)} />
        </label>
        <label className="campo" htmlFor="cot-cantidad">
          <span>{t('compartir.cantidad')}</span>
          <input id="cot-cantidad" type="number" min={1} max={10000} value={cantidad} onChange={(ev) => setCantidad(Math.max(1, Math.round(Number(ev.target.value)) || 1))} />
        </label>
      </div>
      <fieldset className="opcion-chips">
        <legend>{t('compartir.precio')}</legend>
        {precios && (['detal', 'mayorista'] as const).map((k) => (
          <label key={k}>
            <input type="radio" name="cot-precio" checked={tipo === k} onChange={() => setTipo(k)} />
            <span>{t(k === 'detal' ? 'compartir.precioDetal' : 'compartir.precioMayorista', { valor: plata(precios[k]) })}</span>
          </label>
        ))}
        <label>
          <input type="radio" name="cot-precio" checked={tipo === 'otro' || !precios} onChange={() => setTipo('otro')} />
          <span>{t('compartir.precioOtro')}</span>
        </label>
      </fieldset>
      {!precios && <p className="nota">{t('compartir.sinCosteo')}</p>}
      <div className="rejilla-campos">
        {(tipo === 'otro' || !precios) && <CampoDinero id="cot-propio" etiqueta={t('compartir.precioPropio')} valor={propio} poner={setPropio} />}
        <CampoDinero id="cot-abono" etiqueta={t('compartir.abono')} valor={cot.abono} poner={setAbono} />
        <label className="campo" htmlFor="cot-entrega">
          <span>{t('compartir.entrega')}</span>
          <input id="cot-entrega" type="date" value={entrega} onChange={(ev) => setEntrega(ev.target.value)} />
        </label>
      </div>
      <label className="campo-check">
        <input type="checkbox" checked={conIva} onChange={(ev) => setConIva(ev.target.checked)} /> {t('compartir.conIva')}
      </label>
      <p className="medida cotizacion-total" aria-live="polite">{t('compartir.total', { total: plata(cot.total), saldo: plata(cot.saldo) })}</p>
      <div className="acciones">
        <button type="button" className="btn-etiqueta" disabled={haciendo === 'cotizacion' || !cot.total} onClick={() => void pdfCotizacion()}>
          {haciendo === 'cotizacion' ? t('compartir.armando') : t('compartir.pdfCotizacion')}
        </button>
        <WhatsApp texto={textoCotizacion(cot, tt)}>{t('compartir.whatsapp')}</WhatsApp>
      </div>
    </>
  )

  const grupos = e && doc.costeo ? listaCompras(e, doc.costeo, prendas, t('compartir.sinProveedor')) : []
  const copiarCompras = () =>
    navigator.clipboard.writeText(grupos.map((g) => textoCompras(g, doc, tt)).join('\n\n')).then(
      () => avisar(t('compartir.comprasCopiadas')),
      () => avisar(t('compartir.noCopio')),
    )
  const compras = (
    <>
      <p className="nota">{t('compartir.prendasLote', { count: prendas })} {t('compartir.proveedorNota')}</p>
      {grupos.length > 0 && (
        <div className="acciones">
          <button type="button" className="btn-etiqueta" onClick={() => void copiarCompras()}>{t('compartir.copiarCompras')}</button>
        </div>
      )}
      {grupos.map((g) => (
        <div className="compras-proveedor" key={g.proveedor}>
          <h3>{g.proveedor}</h3>
          <ul>
            {g.lineas.map((x, i) => (
              <li key={i}><span>{x.nombre}</span> <span className="medida">{cantidadTexto(x, tt)}{x.total !== null && `, ${plata(x.total)}`}</span></li>
            ))}
          </ul>
          <p className="medida">{plata(g.total)}</p>
          <WhatsApp texto={textoCompras(g, doc, tt)}>{g.proveedor === t('compartir.sinProveedor') ? t('compartir.whatsapp') : t('compartir.whatsappA', { proveedor: g.proveedor })}</WhatsApp>
        </div>
      ))}
    </>
  )

  const orden = (
    <>
      <label className="campo" htmlFor="orden-entrega">
        <span>{t('compartir.entrega')}</span>
        <input id="orden-entrega" type="date" value={entrega} onChange={(ev) => setEntrega(ev.target.value)} />
      </label>
      <p className="nota" role="status">
        {!preset ? t('compartir.tizadaSin') : cargando || !tizada ? t('compartir.tizadaCalculando') : t('compartir.tizadaLista', { largo: (tizada.largoMm / 1000).toLocaleString('es-CO', { maximumFractionDigits: 2 }), ancho: anchoCm })}
      </p>
      <div className="acciones">
        <button type="button" className="btn-etiqueta" disabled={haciendo === 'orden' || Boolean(preset && (cargando || !tizada))} onClick={() => void pdfOrden()}>
          {haciendo === 'orden' ? t('compartir.armando') : t('compartir.pdfOrden')}
        </button>
        <WhatsApp texto={textoOrden(doc, entrega, tt)}>{t('compartir.whatsapp')}</WhatsApp>
      </div>
    </>
  )

  return (
    <section className="compartir" aria-labelledby="h-compartir">
      <h2 id="h-compartir">{t('compartir.titulo')}</h2>
      <p className="nota">{t('compartir.nota')}</p>
      <div className="segmentos" role="tablist" aria-label={t('compartir.titulo')} onKeyDown={teclasPestanas}>
        {PESTANAS.map((x) => (
          <button key={x} type="button" role="tab" id={`tab-compartir-${x}`} aria-selected={x === pestana} tabIndex={x === pestana ? 0 : -1} aria-controls="compartir-activa" onClick={() => setPestana(x)}>
            {t(`compartir.pestana.${x}`)}
          </button>
        ))}
      </div>
      <div className="grupo-opciones compartir-hoja" id="compartir-activa" role="tabpanel" aria-labelledby={`tab-compartir-${pestana}`}>
        {pestana === 'cotizacion' ? cotizar : pestana === 'compras' ? compras : orden}
      </div>
      {haciendo === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('compartir.error')}</p>}
    </section>
  )
}
