// Las tres hojas de la ficha en el editor (3h): Materiales, Procesos y Costos. Todo se puede editar; los totales
// salen del escandallo determinista (src/costos/escandallo.ts) con la foto de precios de la ficha.
import { Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { PUNTADAS_MAQUINA, MAQUINAS } from '../../shared/schemas/plantilla.ts'
import type { MisCostos } from '../../shared/schemas/costos.ts'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import { api } from '../lib/api.ts'
import { TABLA } from '../costos/tabla.ts'
import Origen from './Origen.tsx'
import { armarCosteo, claveAvio, claveProceso, claveTela, completarCosteo, escandallo, ponerTela, type Linea } from '../costos/escandallo.ts'
import { PLANTILLAS, plantillaDe, plantillaPorNombre } from '../catalog/plantillas.ts'
import { completarOperaciones, escalaTalla, faltan, type Contexto } from '../ficha/operaciones.ts'
import presetsJson from '../catalog/presets.json'
import type { Preset } from '../catalog/buscar.ts'
import { consumoConTizada, tallasDeFicha } from '../ficha/tizadaFicha.ts'
import { tallasDe } from '../molde/tallas.ts'
import type { TablaTallas } from '../../shared/schemas/marca.ts'
import { teclasPestanas } from '../lib/pestanas.ts'
import { avisar } from '../lib/avisos.ts'
import Ayuda from './Ayuda.tsx'

const Tizada = lazy(() => import('./Tizada.tsx'))
const presets = presetsJson as Preset[]

type Cambiar = (fn: (d: FichaDoc) => void, campo?: string) => void
type Pestana = 'materiales' | 'procesos' | 'costos'
const PESTANAS: Pestana[] = ['materiales', 'procesos', 'costos']
const hoy = () => new Date().toLocaleDateString('sv')
const dinero = (n: number) => `$ ${Math.round(n).toLocaleString('es-CO')}`
const numero = (n: number, dec = 2) => n.toLocaleString('es-CO', { maximumFractionDigits: dec })

/** Campo numérico: mientras se escribe guarda el texto (para poder teclear "0,"); afuera muestra el valor. */
function Num({ valor, poner, etiqueta, dec = 0, max, placeholder }: { valor: number | null | undefined; poner: (n: number | null) => void; etiqueta: string; dec?: number; max?: number; placeholder?: string }) {
  const [texto, setTexto] = useState<string | null>(null)
  const mostrar = (n: number | null | undefined) => (n === null || n === undefined ? '' : dec ? String(n).replace('.', ',') : String(n))
  const leer = (s: string) => {
    const limpio = dec ? s.replace(/[^\d,.]/g, '').replace(',', '.') : s.replace(/\D/g, '')
    if (limpio === '' || Number.isNaN(Number(limpio))) return null
    const n = Number(limpio)
    return max === undefined ? n : Math.min(max, n)
  }
  return (
    <input
      className="medida"
      inputMode={dec ? 'decimal' : 'numeric'}
      aria-label={etiqueta}
      placeholder={placeholder}
      value={texto ?? mostrar(valor)}
      onFocus={() => setTexto(mostrar(valor))}
      onBlur={() => setTexto(null)}
      onChange={(e) => {
        setTexto(e.target.value)
        poner(leer(e.target.value))
      }}
    />
  )
}

export default function HojasFicha({ doc, cambiar }: { doc: FichaDoc; cambiar: Cambiar }) {
  const { t } = useTranslation()
  const [pestana, setPestana] = useState<Pestana>('materiales')
  const [dir, setDir] = useState(1)
  const [mc, setMc] = useState<Partial<MisCostos> | undefined | null>(null) // null = cargando la marca
  const [tabla, setTabla] = useState<TablaTallas>() // tabla de tallas de la marca (4c), para la tizada
  const [verTizada, setVerTizada] = useState(false)
  const [tizadaUsada, setTizadaUsada] = useState(false)
  // Tizada (4a): solo si la ficha viene de un diseño con molde.
  const preset = presets.find((p) => p.slug === doc.origen?.preset && p.molde)
  const curva = preset && tallasDeFicha(doc, preset.publico, doc.origen?.clienta?.nombre ?? t('molde.aMedida'), tallasDe(tabla))
  // Plantilla de la prenda: por el tipo escrito en la ficha o, si se cambió, por el diseño del que salió.
  const tipoDiseno = presets.find((p) => p.slug === doc.origen?.preset)?.tipo
  const plantilla = plantillaPorNombre(doc.meta.tipoPrenda) ?? (tipoDiseno ? plantillaDe(tipoDiseno) : undefined)
  const contexto = useMemo<Contexto>(() => ({ plantillas: PLANTILLAS, ...(plantilla && { propia: plantilla }), escala: escalaTalla(doc.origen) }), [plantilla, doc.origen])

  useEffect(() => {
    api.marca().then(({ brand }) => { setMc(brand?.costos); setTabla(brand?.tablaTallas) }, () => setMc(undefined))
  }, [])
  // Operaciones sin puntada, largo o minutos (fichas de antes de la 3f): se toman de la misma operación en la plantilla.
  // Foto de precios: una ficha de antes de la 3g la recibe; lo agregado después (otra tela, un avío, el hilo) se completa.
  // Un solo cambio para las dos: dos `cambiar` seguidos parten del mismo doc y el segundo borraría el primero.
  useEffect(() => {
    if (mc === null) return
    const ops = completarOperaciones(doc.operaciones, contexto)
    if (ops === doc.operaciones && doc.costeo && completarCosteo(doc, TABLA, mc, doc.costeo) === doc.costeo) return
    cambiar((d) => {
      if (d.operaciones) d.operaciones = completarOperaciones(d.operaciones, contexto)
      d.costeo = d.costeo ? completarCosteo(d, TABLA, mc, d.costeo) : armarCosteo(d, TABLA, mc, hoy())
    })
  }, [doc, mc, cambiar, contexto])

  if (!doc.costeo) return <p role="status">{t('hojas.preparando')}</p>
  const c = doc.costeo
  const e = escandallo(doc, c)

  const ponerPrecio = (clave: string, valor: number | null) =>
    cambiar((d) => {
      if (d.costeo) d.costeo.precios[clave] = { ...d.costeo.precios[clave], valor, origen: 'usuaria' }
    })
  const ponerProveedor = (clave: string, proveedor: string) =>
    cambiar((d) => {
      if (d.costeo) d.costeo.precios[clave] = { valor: null, origen: 'usuaria', ...d.costeo.precios[clave], proveedor }
    })
  const total = (l: Linea) => (l.total === null ? <span className="falta-precio">{t(l.cantidad === null ? 'hojas.faltaCantidad' : 'costos.loPoneLaMarca')}</span> : dinero(l.total))
  const precioYProveedor = (clave: string, l: Linea | undefined, nombre: string, col: string, dec = 0) => (
    <>
      <td data-col={col}><Num valor={l?.precio} dec={dec} etiqueta={t('hojas.precioDe', { nombre })} placeholder={t('hojas.falta')} poner={(v) => ponerPrecio(clave, v)} /></td>
      <td data-col={t('costos.mis.proveedor')}><input aria-label={t('costos.mis.proveedorDe', { nombre })} maxLength={80} value={c.precios[clave]?.proveedor ?? ''} onChange={(ev) => ponerProveedor(clave, ev.target.value)} /></td>
    </>
  )
  /** Quita la fila y ofrece "Deshacer" unos segundos (UI_AUDIT G-08): vuelve al mismo lugar de la lista. */
  const quitar = (nombre: string, lista: 'avios' | 'operaciones' | 'procesos', i: number) => (
    <button type="button" className="btn-icono" data-variante="quitar" aria-label={t('hojas.quitar', { nombre })} onClick={() => {
      const fila = doc[lista]?.[i]
      if (!fila) return
      cambiar((d) => void d[lista]?.splice(i, 1), lista)
      avisar(t('hojas.quitado', { nombre: nombre || t('hojas.sinNombre') }), () => cambiar((d) => void ((d[lista] ??= []) as (typeof fila)[]).splice(i, 0, fila), lista))
    }}>×</button>
  )
  const telas = TABLA.items.filter((i) => i.categoria === 'tela')
  const agregable = (cats: string[]) => TABLA.items.filter((i) => cats.includes(i.categoria))

  const materiales = (
    <>
      <h3>{t('hojas.telas')} <Origen p={doc.procedencia?.consumo} aceptar={() => cambiar(() => undefined, 'consumo')} /></h3>
      <div className="tabla-desliza" tabIndex={0} role="region" aria-label={t('hojas.telas')}>
        <table className="tabla" data-densidad="densa">
          <thead>
            <tr>
              <th scope="col">{t('plantilla.material')}</th>
              <th scope="col">{t('hojas.tela')}</th>
              <th scope="col">{t('hojas.metros')}</th>
              <th scope="col">{t('hojas.precioM')}</th>
              <th scope="col">{t('costos.mis.proveedor')}</th>
              <th scope="col">{t('hojas.total')}</th>
            </tr>
          </thead>
          <tbody>
            {(doc.consumo ?? []).map((m, i) => {
              const l = e.telas[i]
              return (
                <tr key={i}>
                  <th scope="row" data-col={t('plantilla.material')}>
                    <input aria-label={t('hojas.materialN', { n: i + 1 })} maxLength={60} value={m.material} onChange={(ev) => cambiar((d) => void (d.consumo?.[i] && (d.consumo[i].material = ev.target.value)), 'consumo')} />
                    {m.nota && <span className="nota plantilla-como">{m.nota}</span>}
                  </th>
                  <td data-col={t('hojas.tela')}>
                    <select
                      aria-label={t('hojas.telaDe', { nombre: m.material })}
                      value={m.precio ?? ''}
                      onChange={(ev) =>
                        cambiar((d) => {
                          const x = d.consumo?.[i]
                          if (x) ponerTela(x, telas.find((tt) => tt.id === ev.target.value))
                        }, 'consumo')
                      }
                    >
                      <option value="">{t('hojas.otraTela')}</option>
                      {telas.map((tt) => <option key={tt.id} value={tt.id}>{`${tt.nombre} (${tt.anchoCm} cm)`}</option>)}
                    </select>
                  </td>
                  <td data-col={t('hojas.metros')}><Num valor={m.metros} dec={2} max={10} etiqueta={t('hojas.metrosDe', { nombre: m.material })} poner={(v) => v && cambiar((d) => void (d.consumo?.[i] && (d.consumo[i].metros = v)), 'consumo')} /></td>
                  {precioYProveedor(claveTela(m), l, m.material, t('hojas.precioM'))}
                  <td className="medida" data-col={t('hojas.total')}>{l && total(l)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="nota">{t('hojas.merma', { pct: numero(c.parametros.merma * 100) })}</p>
      {preset && curva && (
        <div className="tizada-ficha">
          <button type="button" className="btn-herramienta" aria-expanded={verTizada} aria-controls="tizada-ficha" onClick={() => setVerTizada(!verTizada)}>{t('tizada.calcular')}</button>
          <p className="nota">{t('tizada.calcularNota')}</p>
          {curva.sinMolde.length > 0 && <p className="nota">{t('tizada.sinMolde', { tallas: curva.sinMolde.join(', ') })}</p>}
          <p role="status" className="nota">{tizadaUsada ? t('tizada.usado') : ''}</p>
          {verTizada && (
            <div id="tizada-ficha">
              <Suspense fallback={<p role="status">{t('tizada.calculando')}</p>}>
                <Tizada slug={preset.slug} nombre={preset.nombre} tallas={curva.tallas} ajustesMolde={doc.origen?.ajustes} lote={curva.lote} anchoCm={doc.consumo?.[0]?.anchoCm}
                  usar={({ tizada, metros, anchoCm }) => {
                    cambiar((d) => {
                      d.consumo = consumoConTizada(d.consumo ?? [], tizada, metros, anchoCm, (k, o) => t(k, o ?? {}))
                      d.procedencia = { ...d.procedencia, consumo: 'tizada' }
                    })
                    setTizadaUsada(true)
                  }} />
              </Suspense>
            </div>
          )}
        </div>
      )}

      <h3>{t('hojas.avios')} <Origen p={doc.procedencia?.avios} aceptar={() => cambiar(() => undefined, 'avios')} /></h3>
      <div className="tabla-desliza" tabIndex={0} role="region" aria-label={t('hojas.avios')}>
        <table className="tabla" data-densidad="densa">
          <thead>
            <tr>
              <th scope="col">{t('plantilla.avio')}</th>
              <th scope="col">{t('plantilla.cantidad')}</th>
              <th scope="col">{t('hojas.precioU')}</th>
              <th scope="col">{t('costos.mis.proveedor')}</th>
              <th scope="col">{t('hojas.total')}</th>
              <th scope="col"><span className="visualmente-oculto">—</span></th>
            </tr>
          </thead>
          <tbody>
            {(doc.avios ?? []).map((a, i) => {
              const l = e.avios[i]
              return (
                <tr key={i}>
                  <th scope="row" data-col={t('plantilla.avio')}>
                    <input aria-label={t('hojas.avioN', { n: i + 1 })} maxLength={60} value={a.nombre} onChange={(ev) => cambiar((d) => void (d.avios?.[i] && (d.avios[i].nombre = ev.target.value)), 'avios')} />
                    {a.largoDe && a.cantidad === null && l?.cantidad != null && <span className="nota plantilla-como">{t('hojas.medido', { m: numero(l.cantidad), op: a.largoDe, pct: numero((a.tension ?? 1) * 100, 1) })}</span>}
                  </th>
                  <td data-col={t('plantilla.cantidad')}>
                    <span className="cantidad-unidad">
                      <Num valor={a.cantidad} dec={2} max={1000} etiqueta={t('hojas.cantidadDe', { nombre: a.nombre })} placeholder={a.largoDe ? t('hojas.segunLargo') : t('plantilla.segunMolde')}
                        poner={(v) => cambiar((d) => void (d.avios?.[i] && (d.avios[i].cantidad = v && v > 0 ? v : null)), 'avios')} />
                      {t(`plantilla.unidades.${a.unidad}`)}
                    </span>
                  </td>
                  {precioYProveedor(claveAvio(a), l, a.nombre, t('hojas.precioU'))}
                  <td className="medida" data-col={t('hojas.total')}>{l && total(l)}</td>
                  <td className="acciones-fila">{quitar(a.nombre, 'avios', i)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <Agregar etiqueta={t('hojas.agregarAvio')} opciones={agregable(['avio', 'empaque'])} otro={t('hojas.otroAvio')}
        elegir={(id, nombre, unidad) => cambiar((d) => void (d.avios ??= []).push({ nombre, cantidad: unidad === 'm' ? null : 1, unidad: unidad === 'm' ? 'm' : 'un', precio: id }), 'avios')} />

      <h3>{t('hojas.hilos')}</h3>
      {e.hilos.length ? (
        <table className="tabla" data-densidad="densa">
          <thead>
            <tr>
              <th scope="col">{t('hojas.hilo')}</th>
              <th scope="col">{t('hojas.metros')}</th>
              <th scope="col">{t('hojas.precioM')}</th>
              <th scope="col">{t('hojas.total')}</th>
            </tr>
          </thead>
          <tbody>
            {e.hilos.map((h) => (
              <tr key={h.clave}>
                <th scope="row">{h.nombre}</th>
                <td className="medida">{numero(h.cantidad ?? 0, 1)} m</td>
                <td className="medida">{h.precio === null ? '—' : `$ ${numero(h.precio)}`}</td>
                <td className="medida">{total(h)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="nota">{t('hojas.sinHilo')}</p>
      )}
      <p className="nota">
        {t('hojas.hiloComo', { pct: numero(c.parametros.desperdicioHilo * 100) })} <Fuente f={TABLA.hilo.factores['301'].fuentes[0]} />
      </p>
      <p className="subtotal-hoja">{t('hojas.subtotalMateriales', { valor: dinero(e.subtotal.telas + e.subtotal.avios + e.subtotal.hilos) })}</p>
    </>
  )

  const ops = doc.operaciones ?? []
  const sinDatos = faltan(ops)
  const procesos = (
    <>
      <h3>{t('hojas.operaciones')}</h3>
      {plantilla?.tiempos && (
        <p className="nota">
          {plantilla.tiempos.nota} {t(`hojas.confianza.${plantilla.tiempos.confianza}`)}{' '}
          {plantilla.tiempos.fuentes.map((f) => <Fuente key={f.url} f={f} />)}
        </p>
      )}
      <div className="tabla-desliza" tabIndex={0} role="region" aria-label={t('hojas.operaciones')}>
        <table className="tabla" data-densidad="densa">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">{t('plantilla.operacion')}</th>
              <th scope="col">{t('plantilla.maquina')}</th>
              <th scope="col">{t('hojas.puntada')}</th>
              <th scope="col">{t('hojas.largo')}</th>
              <th scope="col">{t('hojas.minutos')}</th>
              <th scope="col"><span className="visualmente-oculto">—</span></th>
            </tr>
          </thead>
          <tbody>
            {ops.map((o, i) => {
              const puntadas = PUNTADAS_MAQUINA[o.maquina]
              return (
                <tr key={i}>
                  <td className="medida num-fila">{i + 1}</td>
                  <th scope="row" data-col={`${t('plantilla.operacion')} ${i + 1}`}><input aria-label={t('hojas.operacionN', { n: i + 1 })} maxLength={120} value={o.operacion} onChange={(ev) => cambiar((d) => void (d.operaciones?.[i] && (d.operaciones[i].operacion = ev.target.value)), 'operaciones')} /></th>
                  <td data-col={t('plantilla.maquina')}>
                    <select aria-label={t('hojas.maquinaDe', { n: i + 1 })} value={o.maquina}
                      onChange={(ev) => cambiar((d) => {
                        const x = d.operaciones?.[i]
                        if (!x) return
                        x.maquina = ev.target.value as typeof x.maquina
                        const validas = PUNTADAS_MAQUINA[x.maquina]
                        if (!validas) { delete x.puntada; delete x.largoCm } else if (!x.puntada || !validas.includes(x.puntada)) x.puntada = validas[0]
                      }, 'operaciones')}>
                      {MAQUINAS.map((m) => <option key={m} value={m}>{t(`plantilla.maquinas.${m}`)}</option>)}
                    </select>
                  </td>
                  <td data-col={t('hojas.puntada')}>
                    {puntadas ? (
                      <select aria-label={t('hojas.puntadaDe', { n: i + 1 })} value={o.puntada ?? puntadas[0]} onChange={(ev) => cambiar((d) => void (d.operaciones?.[i] && (d.operaciones[i].puntada = ev.target.value as (typeof puntadas)[number])), 'operaciones')}>
                        {puntadas.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    ) : '—'}
                  </td>
                  <td data-col={t('hojas.largo')}>{puntadas ? <Num valor={o.largoCm} max={3000} etiqueta={t('hojas.largoDe', { n: i + 1 })} poner={(v) => cambiar((d) => { const x = d.operaciones?.[i]; if (x) { if (v) x.largoCm = v; else delete x.largoCm } }, 'operaciones')} /> : '—'}</td>
                  <td data-col={t('hojas.minutos')}><Num valor={o.minutos} dec={2} max={240} etiqueta={t('hojas.minutosDe', { n: i + 1 })} placeholder={t('hojas.falta')} poner={(v) => cambiar((d) => { const x = d.operaciones?.[i]; if (x) { if (v === null) delete x.minutos; else x.minutos = v } }, 'operaciones')} /></td>
                  <td className="acciones-fila">
                    {i > 0 && <button type="button" className="btn-icono" aria-label={t('hojas.subir', { n: i + 1 })} onClick={() => cambiar((d) => { const l = d.operaciones; if (l?.[i] && l[i - 1]) [l[i - 1], l[i]] = [l[i], l[i - 1]] as [typeof l[number], typeof l[number]] }, 'operaciones')}>↑</button>}
                    {quitar(o.operacion, 'operaciones', i)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <button type="button" className="btn-texto" onClick={() => cambiar((d) => void (d.operaciones ??= []).push({ operacion: '', maquina: 'plana', puntada: '301' }), 'operaciones')}>{t('hojas.agregarOperacion')}</button>
      {sinDatos > 0 && (
        <p className="nota">
          {t('hojas.faltanDatos', { count: sinDatos })}{' '}
          <button type="button" className="btn-texto" onClick={() => cambiar((d) => void (d.operaciones = completarOperaciones(d.operaciones, { ...contexto, tipicos: true })))}>{t('hojas.estimar')}</button>
        </p>
      )}
      <p className="subtotal-hoja">{t('hojas.minutosTotal', { min: numero(e.confeccion.minutos), efectivos: numero(e.confeccion.efectivos, 1), pct: numero(c.parametros.eficiencia * 100) })} <Ayuda termino={t('hojas.ayuda.eficiencia.termino')} texto={t('hojas.ayuda.eficiencia.texto')} /></p>

      <h3>{t('hojas.externos')} <Origen p={doc.procedencia?.procesos} aceptar={() => cambiar(() => undefined, 'procesos')} /></h3>
      {(doc.procesos ?? []).length > 0 && (
        <div className="tabla-desliza" tabIndex={0} role="region" aria-label={t('hojas.externos')}>
        <table className="tabla" data-densidad="densa">
          <thead>
            <tr>
              <th scope="col">{t('hojas.proceso')}</th>
              <th scope="col">{t('plantilla.cantidad')}</th>
              <th scope="col">{t('hojas.precioU')}</th>
              <th scope="col">{t('costos.mis.proveedor')}</th>
              <th scope="col">{t('hojas.total')}</th>
              <th scope="col"><span className="visualmente-oculto">—</span></th>
            </tr>
          </thead>
          <tbody>
            {(doc.procesos ?? []).map((x, i) => {
              const l = e.procesos[i]
              return (
                <tr key={i}>
                  <th scope="row" data-col={t('hojas.proceso')}><input aria-label={t('hojas.procesoN', { n: i + 1 })} maxLength={60} value={x.nombre} onChange={(ev) => cambiar((d) => void (d.procesos?.[i] && (d.procesos[i].nombre = ev.target.value)), 'procesos')} /></th>
                  <td data-col={t('plantilla.cantidad')}><Num valor={x.cantidad} dec={1} max={20} etiqueta={t('hojas.cantidadDe', { nombre: x.nombre })} poner={(v) => v && cambiar((d) => void (d.procesos?.[i] && (d.procesos[i].cantidad = v)), 'procesos')} /></td>
                  {precioYProveedor(claveProceso(x), l, x.nombre, t('hojas.precioU'))}
                  <td className="medida" data-col={t('hojas.total')}>{l && total(l)}</td>
                  <td className="acciones-fila">{quitar(x.nombre, 'procesos', i)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
      )}
      <Agregar etiqueta={t('hojas.agregarProceso')} opciones={agregable(['proceso'])} otro={t('hojas.otroProceso')}
        elegir={(id, nombre) => cambiar((d) => void (d.procesos ??= []).push({ nombre, cantidad: 1, precio: id }), 'procesos')} />
    </>
  )

  const p = c.parametros
  const fila = (concepto: ReactNode, como: ReactNode, valor: ReactNode, clase?: string) => (
    <tr className={clase}>
      <th scope="row">{concepto}</th>
      <td>{como}</td>
      <td className="medida">{valor}</td>
    </tr>
  )
  const costos = (
    <>
      {mc === undefined && (
        <p className="aviso">{t('hojas.sinMisCostos')} <a href="#/mis-costos">{t('nav.misCostos')}</a></p>
      )}
      <table className="tabla tabla-costo">
        <caption className="visualmente-oculto">{t('hojas.costoPrenda')}</caption>
        <tbody>
          {fila(t('hojas.c.telas'), t('hojas.c.deMateriales'), dinero(e.subtotal.telas))}
          {fila(t('hojas.c.avios'), t('hojas.c.deMateriales'), dinero(e.subtotal.avios))}
          {fila(t('hojas.c.hilos'), t('hojas.c.deMateriales'), dinero(e.subtotal.hilos))}
          {fila(t('hojas.c.procesos'), t('hojas.c.deProcesos'), dinero(e.subtotal.procesos))}
          {p.confeccion === 'satelite'
            ? fila(t('hojas.c.confeccion'), <Num valor={c.satelite} max={10_000_000} etiqueta={t('hojas.c.satelite')} placeholder={t('hojas.falta')} poner={(v) => cambiar((d) => void (d.costeo && (d.costeo.satelite = v)))} />, e.confeccion.valor === null ? <span className="falta-precio">{t('costos.loPoneLaMarca')}</span> : dinero(e.confeccion.valor))
            : fila(t('hojas.c.confeccion'), t('hojas.c.nomina', { min: numero(e.confeccion.minutos), pct: numero(p.eficiencia * 100), minuto: numero(p.minuto, 1) }), dinero(e.confeccion.valor ?? 0))}
          {fila(
            t('hojas.c.corte'),
            <span className="cantidad-unidad"><Num valor={c.corteMinutos} dec={1} max={240} etiqueta={t('hojas.c.corteMin')} placeholder={t('hojas.falta')} poner={(v) => cambiar((d) => void (d.costeo && (d.costeo.corteMinutos = v)))} /> {t('hojas.c.minPrenda')}</span>,
            e.confeccion.corte === null ? <span className="falta-precio">{t('costos.loPoneLaMarca')}</span> : dinero(e.confeccion.corte),
          )}
          {fila(<>{t('hojas.c.cif')} <Ayuda termino={t('hojas.c.cif')} texto={t('hojas.ayuda.gastos')} /></>, p.fijosMes === null ? t('hojas.c.cifPct', { pct: numero(p.gastosGenerales * 100) }) : t('hojas.c.cifMes', { valor: dinero(p.fijosMes), operarias: p.operarias }), dinero(e.cif.gastos ?? 0))}
          {fila(<>{t('hojas.c.depreciacion')} <Ayuda termino={t('hojas.c.depreciacion')} texto={t('hojas.ayuda.desgaste')} /></>, t('hojas.c.depreciacionComo'), dinero(e.cif.depreciacion))}
          {fila(t('hojas.costoPrenda'), '', dinero(e.costo), 'fila-total')}
        </tbody>
      </table>
      {e.faltan.length > 0 && <p className="aviso">{t('hojas.faltan', { lista: e.faltan.join(', ') })}</p>}

      <h3>{t('hojas.venta', { iva: numero(p.iva * 100) })}</h3>
      <div className="precios-venta">
        {(['mayorista', 'detal'] as const).map((k) => (
          <div key={k} className="precio-venta">
            <span>{t(`hojas.${k}`, { x: numero(p[k]) })}</span>
            <strong>{dinero(e.precio[k])}</strong>
            <small>{t('hojas.conIva', { valor: dinero(e.precio[`${k}Iva`]) })}</small>
          </div>
        ))}
      </div>

      <h3>{t('hojas.equilibrio')} <Ayuda termino={t('hojas.equilibrio')} texto={t('hojas.ayuda.equilibrio')} /></h3>
      {e.equilibrio ? (
        <p>{e.equilibrio.prendas === null ? t('hojas.sinMargen') : t('hojas.equilibrioN', { n: e.equilibrio.prendas.toLocaleString('es-CO'), fijos: dinero(e.equilibrio.fijos) })}</p>
      ) : (
        <p className="nota">{t('hojas.equilibrioFalta')} <a href="#/mis-costos">{t('nav.misCostos')}</a></p>
      )}
      {e.lote && <p>{t('hojas.lote', { n: e.lote.prendas.toLocaleString('es-CO'), valor: dinero(e.lote.costo) })}</p>}
    </>
  )

  return (
    <section className="hojas-ficha" aria-labelledby="h-hojas">
      <h2 id="h-hojas">{t('hojas.titulo')}</h2>
      <div className="segmentos" role="tablist" aria-label={t('hojas.titulo')} onKeyDown={teclasPestanas}>
        {PESTANAS.map((x, i) => (
          <button key={x} type="button" role="tab" id={`tab-hoja-${x}`} aria-selected={x === pestana} tabIndex={x === pestana ? 0 : -1} aria-controls="hoja-activa"
            onClick={() => { setDir(i >= PESTANAS.indexOf(pestana) ? 1 : -1); setPestana(x) }}>
            {t(`hojas.pestana.${x}`)}
          </button>
        ))}
      </div>
      <div className="grupo-opciones" id="hoja-activa" role="tabpanel" aria-labelledby={`tab-hoja-${pestana}`}>
        <div key={pestana} className="grupo-opciones-hoja" style={{ '--dir': dir } as React.CSSProperties}>
          {pestana === 'materiales' ? materiales : pestana === 'procesos' ? procesos : costos}
        </div>
      </div>
      <p className="nota hojas-pie">
        {t('hojas.preciosDel', { fecha: c.fecha.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1'), ciudad: TABLA.ciudad })}{' '}
        <button type="button" className="btn-texto" disabled={mc === null} onClick={() => cambiar((d) => void (d.costeo = armarCosteo(d, TABLA, mc ?? undefined, hoy(), d.costeo)))}>{t('hojas.actualizar')}</button>
        <a className="btn-texto" href="#/mis-costos">{t('nav.misCostos')}</a>
      </p>
    </section>
  )
}

function Fuente({ f }: { f?: { url: string; sitio: string } }) {
  return f ? <a href={f.url} target="_blank" rel="noreferrer">{f.sitio}</a> : null
}

/** Agregar desde la tabla de precios (lista cerrada) o uno propio sin precio. */
function Agregar({ etiqueta, opciones, otro, elegir }: { etiqueta: string; opciones: { id: string; nombre: string; unidad: string }[]; otro: string; elegir: (id: string | null, nombre: string, unidad: string) => void }) {
  return (
    <select className="agregar-de-tabla" aria-label={etiqueta} value=""
      onChange={(ev) => {
        const i = opciones.find((o) => o.id === ev.target.value)
        if (i) elegir(i.id, i.nombre, i.unidad)
        else if (ev.target.value === '_otro') elegir(null, otro, 'u')
      }}>
      <option value="">{etiqueta}</option>
      {opciones.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
      <option value="_otro">{otro}</option>
    </select>
  )
}
