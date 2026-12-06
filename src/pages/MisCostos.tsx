// Mis costos (3g): lo que la marca pone una vez para costear sus fichas. Lo que no ponga se toma de la tabla de
// Medellín, con su fuente a la vista. Se guarda en la marca (brand.datos.costos).
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { misCostos, type ItemPrecio, type MisCostos } from '../../shared/schemas/costos.ts'
import type { Marca } from '../../shared/schemas/marca.ts'
import { api } from '../lib/api.ts'
import { TABLA } from '../costos/tabla.ts'
import { costoMinuto } from '../costos/escandallo.ts'

const pesos = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: n < 1000 ? 1 : 0 })
const leer = (s: string) => (s.trim() === '' ? null : Math.max(0, Math.round(Number(s.replace(/\D/g, '')) || 0)))
const CATEGORIAS = ['tela', 'hilo', 'avio', 'empaque', 'proceso', 'maquina'] as const

export default function MisCostos() {
  const { t } = useTranslation()
  const [marca, setMarca] = useState<Partial<Marca> & { nombre: string }>()
  const [mc, setMc] = useState<MisCostos>(() => misCostos.parse({}))
  const [estado, setEstado] = useState<'cargando' | '' | 'guardando' | 'guardado' | 'error'>('cargando')

  useEffect(() => {
    api.marca().then(
      ({ brand }) => {
        setMarca(brand ?? { nombre: '' })
        if (brand?.costos) setMc(misCostos.parse(brand.costos))
        setEstado('')
      },
      () => setEstado('error'),
    )
  }, [])

  if (estado === 'cargando' || !marca) return <p role="status">{t('fichas.cargando')}</p>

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
      await api.guardarMarca({ tallas: ['S', 'M', 'L'], colores: [], responsable: '', coleccion: '', ...marca, costos: mc } as Marca)
      setEstado('guardado')
    } catch {
      setEstado('error')
    }
  }

  const n = TABLA.nomina
  const minuto = costoMinuto(TABLA, mc)
  const fuente = (f?: { url: string; sitio: string }) => f && <a href={f.url} target="_blank" rel="noreferrer">{f.sitio}</a>
  const num = (id: string, etiqueta: string, valor: number | null, set: (v: number | null) => void, ayuda?: string) => (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input id={id} className="medida" inputMode="numeric" value={valor ?? ''} placeholder={ayuda} onChange={(e) => set(leer(e.target.value))} />
    </div>
  )
  const items = (c: (typeof CATEGORIAS)[number]) => TABLA.items.filter((i) => i.categoria === c)

  return (
    <article className="mis-costos">
      <h1>{t('costos.mis.titulo')}</h1>
      <p>{t('costos.mis.intro', { ciudad: TABLA.ciudad, fecha: TABLA.consultado })}</p>

      <form onSubmit={(e) => void guardar(e)}>
        {!marca.tallas && (
          <div className="campo">
            <label htmlFor="mc-marca">{t('costos.mis.nombreMarca')}</label>
            <input id="mc-marca" required maxLength={60} value={marca.nombre} onChange={(e) => setMarca({ ...marca, nombre: e.target.value })} />
          </div>
        )}

        <section aria-labelledby="h-quien">
          <h2 id="h-quien">{t('costos.mis.quien')}</h2>
          <fieldset className="segmentado">
            <legend className="visualmente-oculto">{t('costos.mis.quien')}</legend>
            {(['nomina', 'satelite'] as const).map((v) => (
              <label key={v}>
                <input type="radio" name="confeccion" checked={mc.confeccion === v} onChange={() => cambiar({ confeccion: v })} />
                <span>{t(`costos.mis.confeccion.${v}`)}</span>
              </label>
            ))}
          </fieldset>
          {mc.confeccion === 'satelite' ? (
            <p className="nota">{t('costos.mis.sateliteAyuda')}</p>
          ) : (
            <>
              <div className="rejilla">
                {num('mc-operarias', t('costos.mis.operarias'), mc.operarias, (v) => cambiar({ operarias: Math.min(500, Math.max(1, v ?? 1)) }))}
                {num('mc-salario', t('costos.mis.salario'), mc.salario, (v) => cambiar({ salario: v }), t('costos.mis.minimo', { valor: pesos(n.salarioMinimo.valor) }))}
                {num('mc-eficiencia', t('costos.mis.eficiencia'), Math.round(mc.eficiencia * 100), (v) => cambiar({ eficiencia: Math.min(100, Math.max(30, v ?? 80)) / 100 }))}
                <div className="campo">
                  <label htmlFor="mc-arl">{t('costos.mis.arl')}</label>
                  <select id="mc-arl" value={mc.arl} onChange={(e) => cambiar({ arl: Number(e.target.value) })}>
                    {n.arl.valor.map((v, i) => <option key={i} value={i + 1}>{t('costos.mis.clase', { n: i + 1, pct: (v * 100).toLocaleString('es-CO') })}</option>)}
                  </select>
                </div>
              </div>
              <p className="etiqueta-segmentado" aria-hidden="true">{t('costos.mis.empleador')}</p>
              <fieldset className="segmentado">
                <legend className="visualmente-oculto">{t('costos.mis.empleador')}</legend>
                {(['no-exonerado', 'exonerado'] as const).map((v) => (
                  <label key={v}>
                    <input type="radio" name="empleador" checked={mc.empleador === v} onChange={() => cambiar({ empleador: v })} />
                    <span>{t(`costos.mis.empleadores.${v}`)}</span>
                  </label>
                ))}
              </fieldset>
              <p className="resultado-costo" role="status">
                {t('costos.mis.minuto', { valor: pesos(minuto) })}{' '}
                <small className="nota">{t('costos.mis.minutoComo', { horas: n.horasMes.valor })} {fuente(n.cargaExonerado.fuentes[0])}</small>
              </p>
            </>
          )}
        </section>

        <section aria-labelledby="h-gastos">
          <h2 id="h-gastos">{t('costos.mis.gastos')}</h2>
          <p className="nota">{t('costos.mis.gastosAyuda', { pct: TABLA.gastosGenerales.valor * 100 })}</p>
          <div className="rejilla">
            {num('mc-arriendo', t('costos.mis.arriendo'), mc.arriendo, (v) => cambiar({ arriendo: v }), t('costos.mis.arriendoRef', { valor: pesos(TABLA.arriendoM2Mes.valor) }))}
            {num('mc-servicios', t('costos.mis.servicios'), mc.servicios, (v) => cambiar({ servicios: v }), t('costos.mis.serviciosRef', { valor: pesos(TABLA.energiaKwh.valor) }))}
            {num('mc-otros', t('costos.mis.otros'), mc.otros, (v) => cambiar({ otros: v }))}
          </div>
        </section>

        <section aria-labelledby="h-venta">
          <h2 id="h-venta">{t('costos.mis.venta')}</h2>
          <div className="rejilla">
            {(['mayorista', 'detal'] as const).map((k) => (
              <div className="campo" key={k}>
                <label htmlFor={`mc-${k}`}>{t(`costos.mis.${k}`)}</label>
                <input id={`mc-${k}`} className="medida" type="number" min={1} max={10} step={0.1} value={mc[k]} onChange={(e) => cambiar({ [k]: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} />
              </div>
            ))}
          </div>
          <p className="nota">{t('costos.mis.ventaAyuda', { iva: TABLA.precioVenta.iva.valor * 100 })} {fuente(TABLA.precioVenta.detal.fuentes[0])}</p>
        </section>

        <section aria-labelledby="h-precios">
          <h2 id="h-precios">{t('costos.mis.precios')}</h2>
          <p className="nota">{t('costos.mis.preciosAyuda')}</p>
          {CATEGORIAS.map((c) => (
            <details className="grupo-molde" key={c}>
              <summary>{t(`costos.categoria.${c}`)} ({items(c).length})</summary>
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
                  {items(c).map((i) => (
                    <FilaPrecio key={i.id} i={i} propio={mc.precios[i.id]} cambiar={(v) => precio(i.id, v)} fuente={fuente} />
                  ))}
                </tbody>
              </table>
            </details>
          ))}
        </section>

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

function FilaPrecio({ i, propio, cambiar, fuente }: { i: ItemPrecio; propio?: { valor: number; proveedor: string }; cambiar: (v: Partial<{ valor: number | null; proveedor: string }>) => void; fuente: (f?: { url: string; sitio: string }) => React.ReactNode }) {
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
          <>
            {`$ ${pesos(i.mediana)} / ${unidad}`}
            <span className="nota plantilla-como">
              {i.min !== undefined && i.max !== undefined && `${t('costos.rango', { min: pesos(i.min), max: pesos(i.max) })} · `}
              {fuente(i.fuentes[0])}
            </span>
          </>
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
