// Mis costos (3g; UI_AUDIT CO-01): lo que la marca pone una vez para costear sus fichas. Tres pasos a la vista
// (quién cose, lo que pagas al mes, cómo vendes), tus precios por categoría y, plegado, lo del contador (ARL, aportes,
// eficiencia, máquinas y fuentes). Lo que no ponga se toma de la tabla de Medellín. Se guarda en brand.datos.costos.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { misCostos, type ItemPrecio, type MisCostos } from '../../shared/schemas/costos.ts'
import type { Marca } from '../../shared/schemas/marca.ts'
import { api } from '../lib/api.ts'
import { TABLA } from '../costos/tabla.ts'
import { costoMinuto } from '../costos/escandallo.ts'
import Ayuda from '../components/Ayuda.tsx'
import QuienCose from '../components/QuienCose.tsx'

type Fuente = { url: string; sitio: string; fecha: string }
type Categoria = ItemPrecio['categoria']
const pesos = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: n < 1000 ? 1 : 0 })
const leer = (s: string) => (s.trim() === '' ? null : Math.max(0, Math.round(Number(s.replace(/\D/g, '')) || 0)))
const fecha = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
// Un enlace por sitio (varias páginas del mismo sitio repetían el nombre).
const enlaces = (fs: Fuente[]) => fs.filter((f, i) => fs.findIndex((g) => g.sitio === f.sitio) === i).map((f, i) => <span key={f.url}>{i > 0 && ', '}<a href={f.url} target="_blank" rel="noreferrer">{f.sitio}</a></span>)
const PRECIOS: Categoria[] = ['tela', 'hilo', 'avio', 'empaque', 'proceso']
const n = TABLA.nomina
const FUENTES = { salario: n.salarioMinimo, auxilio: n.auxilioTransporte, horas: n.horasMes, carga: n.cargaNoExonerado, arl: n.arl, energia: TABLA.energiaKwh, arriendo: TABLA.arriendoM2Mes, gastos: TABLA.gastosGenerales, venta: TABLA.precioVenta.detal, iva: TABLA.precioVenta.iva }

export default function MisCostos() {
  const { t } = useTranslation()
  const [marca, setMarca] = useState<Partial<Marca>>()
  const [mc, setMc] = useState<MisCostos>(() => misCostos.parse({}))
  const [estado, setEstado] = useState<'cargando' | '' | 'guardando' | 'guardado' | 'error'>('cargando')

  useEffect(() => {
    api.marca().then(
      ({ brand }) => {
        setMarca(brand ?? {})
        if (brand?.costos) setMc(misCostos.parse(brand.costos))
        setEstado('')
      },
      () => setEstado('error'),
    )
  }, [])

  if (!marca) {
    return estado === 'error' ? (
      <div className="aviso" data-tipo="error" role="alert">
        <p>{t('error.red')}</p>
        <button type="button" className="btn-texto" onClick={() => window.location.reload()}>{t('fichas.reintentar')}</button>
      </div>
    ) : <p role="status">{t('fichas.cargando')}</p>
  }

  const cambiar = (p: Partial<MisCostos>) => {
    setMc((m) => ({ ...m, ...p }))
    setEstado('')
  }
  const precio = (id: string, v: Partial<{ valor: number | null; proveedor: string }>) => {
    const antes = mc.precios[id] ?? { valor: 0, proveedor: '' }
    const nuevo = { ...antes, ...v }
    const resto = Object.fromEntries(Object.entries(mc.precios).filter(([k]) => k !== id))
    cambiar({ precios: nuevo.valor === null ? resto : { ...resto, [id]: { valor: nuevo.valor, proveedor: nuevo.proveedor } } })
  }

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    setEstado('guardando')
    try {
      await api.guardarMarca({ nombre: '', responsable: '', coleccion: '', tallas: ['S', 'M', 'L'], colores: [], ...marca, costos: mc })
      setEstado('guardado')
    } catch {
      setEstado('error')
    }
  }

  const nomina = mc.confeccion === 'nomina'
  const num = (id: string, etiqueta: string, valor: number | null, set: (v: number | null) => void, placeholder?: string, nota?: string) => (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input id={id} className="medida" inputMode="numeric" value={valor ?? ''} placeholder={placeholder} aria-describedby={nota ? `${id}-nota` : undefined} onChange={(e) => set(leer(e.target.value))} />
      {nota && <small className="nota" id={`${id}-nota`}>{nota}</small>}
    </div>
  )
  const paso = (i: number, id: string, titulo: string, hijos: ReactNode) => (
    <section className="paso-costo" aria-labelledby={id}>
      <h2 id={id}><span className="medida" aria-hidden="true">{i}</span>{titulo}</h2>
      {hijos}
    </section>
  )
  const grupo = (c: Categoria) => {
    const items = TABLA.items.filter((i) => i.categoria === c)
    const propios = items.filter((i) => mc.precios[i.id]).length
    return (
      <details className="grupo-molde" key={c}>
        <summary>
          {t(`costos.categoria.${c}`)} ({items.length})
          {propios > 0 && <span className="cuenta-propios">{t('costos.mis.propios', { count: propios })}</span>}
        </summary>
        <table className="tabla" data-densidad="densa">
          <thead>
            <tr>
              <th scope="col">{t('costos.mis.insumo')}</th>
              <th scope="col">{t('costos.mis.referencia')}</th>
              <th scope="col">{t('costos.mis.tuPrecio')}</th>
              <th scope="col">{t('costos.mis.proveedor')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => <FilaPrecio key={i.id} i={i} propio={mc.precios[i.id]} cambiar={(v) => precio(i.id, v)} />)}
          </tbody>
        </table>
      </details>
    )
  }

  return (
    <article className="mis-costos">
      <h1>{t('costos.mis.titulo')}</h1>
      <p>{t('costos.mis.intro', { ciudad: TABLA.ciudad })}</p>

      <form onSubmit={(e) => void guardar(e)}>
        {paso(1, 'h-quien', t('costos.mis.quien'), <QuienCose mc={mc} cambiar={cambiar} id="mc" leyendaOculta />)}

        {paso(2, 'h-gastos', t('costos.mis.gastos'), (
          <>
            <div className="rejilla">
              {nomina && num('mc-salario', t(mc.operarias > 1 ? 'costos.mis.salario' : 'costos.mis.salarioSola'), mc.salario, (v) => cambiar({ salario: v }), t('costos.mis.minimo', { valor: pesos(n.salarioMinimo.valor) }))}
              {num('mc-arriendo', t('costos.mis.arriendo'), mc.arriendo, (v) => cambiar({ arriendo: v }))}
              {num('mc-servicios', t('costos.mis.servicios'), mc.servicios, (v) => cambiar({ servicios: v }))}
              {num('mc-otros', t('costos.mis.otros'), mc.otros, (v) => cambiar({ otros: v }))}
            </div>
            <p className="nota">{t('costos.mis.gastosAyuda', { pct: TABLA.gastosGenerales.valor * 100 })}</p>
            {nomina && (
              <p className="resultado-costo" role="status">
                {t('costos.mis.minuto', { valor: pesos(costoMinuto(TABLA, mc)) })}
                <small className="nota">{t('costos.mis.minutoComo', { horas: n.horasMes.valor })}</small>
              </p>
            )}
          </>
        ))}

        {paso(3, 'h-venta', t('costos.mis.venta'), (
          <>
            <div className="rejilla">
              {(['mayorista', 'detal'] as const).map((k) => (
                <div className="campo" key={k}>
                  <label htmlFor={`mc-${k}`}>{t(`costos.mis.${k}`)}</label>
                  <input id={`mc-${k}`} className="medida" type="number" min={1} max={10} step={0.1} value={mc[k]} onChange={(e) => cambiar({ [k]: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} />
                </div>
              ))}
            </div>
            <p className="nota">{t('costos.mis.ventaAyuda', { iva: TABLA.precioVenta.iva.valor * 100 })}</p>
          </>
        ))}

        <section className="precios-costos" aria-labelledby="h-precios">
          <h2 id="h-precios">{t('costos.mis.precios')}</h2>
          <p className="nota">{t('costos.mis.preciosAyuda')}</p>
          {PRECIOS.map(grupo)}
        </section>

        <details className="grupo-molde contador">
          <summary>
            <span>{t('costos.mis.contador')}<small className="nota">{t('costos.mis.contadorResumen')}</small></span>
          </summary>
          <div className="contador-cuerpo">
            <div className="rejilla">
              {nomina && (
                <div className="campo">
                  <label htmlFor="mc-arl">{t('costos.mis.arl')}</label>
                  <select id="mc-arl" value={mc.arl} aria-describedby="mc-arl-nota" onChange={(e) => cambiar({ arl: Number(e.target.value) })}>
                    {n.arl.valor.map((v, i) => <option key={i} value={i + 1}>{t('costos.mis.clase', { n: i + 1, pct: (v * 100).toLocaleString('es-CO') })}</option>)}
                  </select>
                  <small className="nota" id="mc-arl-nota">{t('costos.mis.arlAyuda')}</small>
                </div>
              )}
              {num('mc-eficiencia', t('costos.mis.eficiencia'), Math.round(mc.eficiencia * 100), (v) => cambiar({ eficiencia: Math.min(100, Math.max(30, v ?? 80)) / 100 }), undefined, t('hojas.ayuda.eficiencia.texto'))}
            </div>
            {nomina && (
              <fieldset className="segmentado segmentado-apila" aria-describedby="mc-empleador-nota">
                <legend>{t('costos.mis.empleador')}</legend>
                {(['no-exonerado', 'exonerado'] as const).map((v) => (
                  <label key={v}>
                    <input type="radio" name="empleador" checked={mc.empleador === v} onChange={() => cambiar({ empleador: v })} />
                    <span>{t(`costos.mis.empleadores.${v}`)}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {nomina && <p className="nota" id="mc-empleador-nota">{t('costos.mis.empleadorAyuda')}</p>}
            <h3>{t('costos.mis.maquinas')}</h3>
            <p className="nota">{t('hojas.ayuda.desgaste')}</p>
            {grupo('maquina')}
            <h3>{t('costos.mis.fuentes')}</h3>
            <p className="nota">{t('costos.mis.fuentesAyuda', { ciudad: TABLA.ciudad, fecha: fecha(TABLA.consultado) })}</p>
            <ul className="fuentes-costos">
              {Object.entries(FUENTES).map(([k, v]) => <li key={k}>{t(`costos.mis.fuente.${k}`)}: {enlaces(v.fuentes)}</li>)}
            </ul>
          </div>
        </details>

        <div className="acciones">
          <button className="btn-etiqueta" disabled={estado === 'guardando'}>{estado === 'guardando' ? t('costos.mis.guardando') : t('costos.mis.guardar')}</button>
          <span role="status" className="nota">{estado === 'guardado' ? t('costos.mis.guardado') : ''}</span>
          <a className="btn-texto" href="#/fichas">{t('costos.mis.volver')}</a>
        </div>
        {estado === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('error.red')}</p>}
      </form>
    </article>
  )
}

function FilaPrecio({ i, propio, cambiar }: { i: ItemPrecio; propio?: { valor: number; proveedor: string }; cambiar: (v: Partial<{ valor: number | null; proveedor: string }>) => void }) {
  const { t } = useTranslation()
  const unidad = t(`costos.unidad.${i.unidad}`)
  return (
    <tr>
      <th scope="row">
        {i.nombre}
        {i.anchoCm && <span className="nota plantilla-como">{t('costos.ancho', { cm: i.anchoCm })}</span>}
      </th>
      <td>
        {i.mediana === null ? (
          <span className="falta-precio">{t('costos.loPoneLaMarca')}</span>
        ) : (
          <span className="referencia-precio">
            {`$ ${pesos(i.mediana)} / ${unidad}`}
            {/* Rango, nota, fuente y qué tan seguro es el dato: detrás del "?" (UI_AUDIT CO-01). */}
            <Ayuda termino={i.nombre} etiqueta={t('costos.mis.deDonde', { nombre: i.nombre })} texto={
              <>
                {i.min !== undefined && i.max !== undefined && <span>{t('costos.rango', { min: pesos(i.min), max: pesos(i.max) })}</span>}
                {i.nota && <span>{i.nota}</span>}
                {i.fuentes[0] && <span>{t('costos.mis.consultado', { fecha: fecha(i.fuentes[0].fecha) })} {enlaces(i.fuentes)}</span>}
                <span>{t(`costos.mis.confianza.${i.confianza}`)}</span>
              </>
            } />
          </span>
        )}
      </td>
      <td>
        <input className="medida" inputMode="numeric" aria-label={t('costos.mis.tuPrecioDe', { nombre: i.nombre })} placeholder={t('costos.mis.tuPrecio')} value={propio?.valor ?? ''} onChange={(e) => cambiar({ valor: leer(e.target.value) })} />
      </td>
      <td>
        <input aria-label={t('costos.mis.proveedorDe', { nombre: i.nombre })} placeholder={t('costos.mis.proveedor')} maxLength={80} disabled={!propio} value={propio?.proveedor ?? ''} onChange={(e) => cambiar({ proveedor: e.target.value })} />
      </td>
    </tr>
  )
}
