// Asistente "Arma tu taller" (UI_AUDIT U-01): marca, tallas y colores, y tarifas, en 3 pasos que se pueden saltar;
// cada valor trae su respuesta por defecto. Todo va a `brand.datos` (sin migración). Al final, qué hacer primero.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { misCostos, type MisCostos } from '../../shared/schemas/costos.ts'
import type { Marca } from '../../shared/schemas/marca.ts'
import { CamposMarca, CamposTallas } from '../components/CamposMarca.tsx'
import { recargarTaller } from '../clientas/taller.ts'
import { costoMinuto } from '../costos/escandallo.ts'
import { TABLA } from '../costos/tabla.ts'
import { api } from '../lib/api.ts'
import { formDe, marcaDe, type FormMarca } from '../lib/marca.ts'
import { verBienvenida } from '../lib/bienvenida.ts'

const PASOS = ['marca', 'tallas', 'tarifas'] as const
const pesos = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 0 })

export default function Bienvenida() {
  const { t } = useTranslation()
  const [base, setBase] = useState<Partial<Marca> | null>()
  const [f, setF] = useState<FormMarca>(() => formDe(null))
  const [mc, setMc] = useState<MisCostos>(() => misCostos.parse({}))
  const [paso, setPaso] = useState(0) // 3 = listo
  const [estado, setEstado] = useState<'' | 'guardando' | 'invalida' | 'error'>('')
  const titulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    verBienvenida()
    api.marca().then(
      ({ brand }) => {
        setBase(brand)
        setF(formDe(brand))
        if (brand?.costos) setMc(misCostos.parse(brand.costos))
      },
      () => setBase(null),
    )
  }, [])
  // Cada paso nuevo se anuncia: el foco pasa a su título.
  useEffect(() => titulo.current?.focus({ preventScroll: true }), [paso])

  const seguir = () => {
    setEstado('')
    setPaso((p) => p + 1)
    window.scrollTo({ top: 0 })
  }
  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    const m = marcaDe(base, f)
    if (!m) return setEstado('invalida')
    setEstado('guardando')
    try {
      const { brand } = await api.guardarMarca({ ...m, ...(PASOS[paso] === 'tarifas' && { costos: mc }) })
      setBase(brand)
      await recargarTaller()
      seguir()
    } catch {
      setEstado('error')
    }
  }

  if (base === undefined) return <p role="status">{t('taller.cargando')}</p>

  const nomina = mc.confeccion === 'nomina'
  const numero = (id: 'operarias' | 'salario' | 'mayorista' | 'detal', min: number, max: number, paso: number, ayuda?: string) => (
    <div className="campo">
      <label htmlFor={`bv-${id}`}>{t(`costos.mis.${id}`)}</label>
      <input id={`bv-${id}`} className="medida" type="number" min={min} max={max} step={paso} value={mc[id] ?? ''} placeholder={ayuda}
        aria-describedby={ayuda ? `bv-${id}-ayuda` : undefined}
        onChange={(e) => {
          const v = e.target.value === '' ? null : Math.min(max, Math.max(min, Number(e.target.value)))
          setMc({ ...mc, [id]: id === 'salario' ? (v === null ? null : Math.round(v)) : (v ?? min) })
        }} />
      {ayuda && <small className="nota" id={`bv-${id}-ayuda`}>{ayuda}</small>}
    </div>
  )

  return (
    <article className="bienvenida">
      <h1>{t('taller.asistente')}</h1>
      <ol className="bienvenida-pasos" aria-label={t('taller.pasos')}>
        {PASOS.map((p, i) => (
          <li key={p} aria-current={i === paso ? 'step' : undefined} data-hecho={i < paso || undefined}>
            <span className="medida">{i + 1}</span> {t(`taller.paso.${p}`)}
          </li>
        ))}
      </ol>

      {paso < 3 ? (
        <form className="bienvenida-paso" onSubmit={(e) => void guardar(e)} noValidate>
          <h2 ref={titulo} tabIndex={-1}>{t('taller.pasoDe', { n: paso + 1, total: 3, nombre: t(`taller.paso.${PASOS[paso]}`) })}</h2>
          <p className="nota">{t(`taller.ayuda.${PASOS[paso]}`)}</p>
          {PASOS[paso] === 'marca' && <CamposMarca f={f} set={setF} />}
          {PASOS[paso] === 'tallas' && <CamposTallas f={f} set={setF} />}
          {PASOS[paso] === 'tarifas' && (
            <>
              <fieldset className="segmentado">
                <legend>{t('costos.mis.quien')}</legend>
                {(['nomina', 'satelite'] as const).map((v) => (
                  <label key={v}>
                    <input type="radio" name="bv-confeccion" checked={mc.confeccion === v} onChange={() => setMc({ ...mc, confeccion: v })} />
                    <span>{t(`costos.mis.confeccion.${v}`)}</span>
                  </label>
                ))}
              </fieldset>
              {nomina ? (
                <div className="rejilla-campos">
                  {numero('operarias', 1, 500, 1)}
                  {numero('salario', 0, 100_000_000, 1000, t('costos.mis.minimo', { valor: pesos(TABLA.nomina.salarioMinimo.valor) }))}
                </div>
              ) : (
                <p className="nota">{t('costos.mis.sateliteAyuda')}</p>
              )}
              <div className="rejilla-campos">
                {numero('mayorista', 1, 10, 0.1)}
                {numero('detal', 1, 10, 0.1)}
              </div>
              {nomina && <p className="medida-resumen">{t('taller.minuto', { valor: pesos(costoMinuto(TABLA, mc)) })}</p>}
              <p className="nota">{t('taller.masEnCostos')}</p>
            </>
          )}
          {estado === 'invalida' && <p className="aviso" data-tipo="error" role="alert">{t('taller.invalida')}</p>}
          {estado === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('taller.error')}</p>}
          <div className="acciones">
            <button className="btn-etiqueta" disabled={estado === 'guardando'}>{estado === 'guardando' ? t('taller.guardando') : t(paso === 2 ? 'taller.terminar' : 'taller.siguiente')}</button>
            <button type="button" className="btn-texto" onClick={seguir}>{t('taller.saltar')}</button>
            {paso > 0 && <button type="button" className="btn-texto" onClick={() => setPaso(paso - 1)}>{t('taller.atras')}</button>}
          </div>
        </form>
      ) : (
        <section className="bienvenida-paso" aria-labelledby="bv-listo">
          <h2 id="bv-listo" ref={titulo} tabIndex={-1}>{t('taller.listo')}</h2>
          <p className="nota">{t('taller.listoNota')}</p>
          <ul className="bienvenida-caminos">
            <li><a className="btn-etiqueta" href="#/">{t('taller.camino.catalogo')}</a></li>
            <li><a className="btn-texto" href="#/fichas/foto">{t('taller.camino.foto')}</a></li>
            <li><a className="btn-texto" href="#/clientas">{t('taller.camino.clienta')}</a></li>
          </ul>
        </section>
      )}
    </article>
  )
}
