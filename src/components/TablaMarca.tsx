// Tabla de tallas de la marca (4c, en Mi taller): reemplaza en el molde las tallas estándar de su línea.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MEDIDAS } from '../../catalog/es.ts'
import { marca as esquemaMarca, type Marca, type TablaTallas } from '../../shared/schemas/marca.ts'
import { aCm, aMm, enCm } from '../clientas/cm.ts'
import { recargarTaller } from '../clientas/taller.ts'
import { api } from '../lib/api.ts'
import { TALLAS } from '../molde/tallas.ts'

/** Columnas de la tabla de tallas de la marca. */
const COLUMNAS = ['chest', 'waist', 'seat', 'hpsToWaistBack', 'inseam']

/** `marca` es la que tiene la página (Mi taller): la tabla se guarda junto con lo demás de la marca. */
export default function TablaMarca({ marca, guardada }: { marca: Partial<Marca>; guardada: (m: Marca) => void }) {
  const { t } = useTranslation()
  const [linea, setLinea] = useState<TablaTallas['linea']>(marca.tablaTallas?.linea ?? 'dama')
  const [filas, setFilas] = useState(() =>
    (marca.tablaTallas?.tallas ?? []).map((x) => ({ nombre: x.nombre, cm: enCm(Object.fromEntries(Object.entries(x.medidas).filter((e): e is [string, number] => typeof e[1] === 'number'))) })),
  )
  const [estado, setEstado] = useState<'' | 'guardando' | 'guardada' | 'invalida' | 'error'>('')
  const estandar = () =>
    setFilas(TALLAS.filter((x) => x.grupo === linea).map((x) => ({ nombre: x.letra, cm: Object.fromEntries(COLUMNAS.map((k) => [k, aCm(x.medidas[k] === undefined ? undefined : Math.round(x.medidas[k] / 10) * 10)])) })))
  const cambiar = (i: number, f: { nombre: string; cm: Record<string, string> }) => setFilas(filas.map((x, j) => (j === i ? f : x)))

  const guardar = async (quitar = false) => {
    const tallas = filas.filter((f) => f.nombre.trim()).map((f) => ({ nombre: f.nombre.trim(), medidas: aMm(f.cm) }))
    if (tallas.some((x) => !x.medidas)) return setEstado('invalida')
    const base: Partial<Marca> = { ...marca }
    delete base.tablaTallas
    const r = esquemaMarca.safeParse({ ...base, ...(!quitar && tallas.length > 0 && { tablaTallas: { linea, tallas } }) })
    if (!r.success) return setEstado('invalida')
    setEstado('guardando')
    try {
      const { brand } = await api.guardarMarca(r.data)
      guardada(brand)
      if (quitar) setFilas([])
      await recargarTaller()
      setEstado('guardada')
    } catch {
      setEstado('error')
    }
  }

  return (
    <section className="tabla-marca" aria-labelledby="h-tabla-marca">
      <h2 id="h-tabla-marca">{t('clientas.tablaTitulo')}</h2>
      <p className="nota">{t('clientas.tablaAyuda')}</p>
      <fieldset className="segmentado">
        <legend className="visualmente-oculto">{t('molde.linea')}</legend>
        {(['dama', 'caballero'] as const).map((g) => (
          <label key={g}>
            <input type="radio" name="linea-marca" checked={linea === g} onChange={() => setLinea(g)} />
            <span>{t(`molde.${g}`)}</span>
          </label>
        ))}
      </fieldset>
      {filas.length === 0 ? (
        <p className="nota">{t('clientas.tablaVacia')}</p>
      ) : (
        <div className="tabla-marca-scroll" tabIndex={0} role="region" aria-labelledby="h-tabla-marca">
          <table className="tabla" data-densidad="densa">
            <thead>
              <tr>
                <th scope="col">{t('clientas.talla')}</th>
                {COLUMNAS.map((k) => <th scope="col" key={k}>{MEDIDAS[k]} <span className="medida">cm</span></th>)}
                <th scope="col"><span className="visualmente-oculto">{t('clientas.quitarTalla')}</span></th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f, i) => (
                <tr key={i}>
                  <td><input aria-label={t('clientas.nombreTalla', { n: i + 1 })} value={f.nombre} maxLength={12} onChange={(e) => cambiar(i, { ...f, nombre: e.target.value })} /></td>
                  {COLUMNAS.map((k) => (
                    <td key={k}>
                      <input inputMode="decimal" aria-label={`${MEDIDAS[k]} (${f.nombre || i + 1})`} value={f.cm[k] ?? ''} onChange={(e) => cambiar(i, { ...f, cm: { ...f.cm, [k]: e.target.value } })} />
                    </td>
                  ))}
                  <td><button type="button" className="btn-icono" data-variante="quitar" aria-label={t('clientas.quitarTallaN', { nombre: f.nombre || i + 1 })} onClick={() => setFilas(filas.filter((_, j) => j !== i))}>×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="acciones">
        <button type="button" className="btn-texto" disabled={filas.length >= 12} onClick={() => setFilas([...filas, { nombre: '', cm: {} }])}>{t('clientas.agregarTalla')}</button>
        {filas.length === 0 && <button type="button" className="btn-texto" onClick={estandar}>{t('clientas.empezarEstandar')}</button>}
        <button type="button" className="btn-etiqueta" disabled={estado === 'guardando'} onClick={() => void guardar()}>{t('clientas.guardarTabla')}</button>
        {marca.tablaTallas && <button type="button" className="btn-texto" data-variante="peligro" onClick={() => void guardar(true)}>{t('clientas.quitarTabla')}</button>}
      </div>
      <p role="status" className="nota">{estado === 'guardada' ? t('clientas.tablaGuardada') : ''}</p>
      {(estado === 'invalida' || estado === 'error') && <p className="aviso" data-tipo="error" role="alert">{t(`clientas.${estado}`)}</p>}
    </section>
  )
}

