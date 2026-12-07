// Mi taller (UI_AUDIT U-01, CL-02): lo fijo de la marca en un solo lugar. Nombre, responsable y colección; tallas
// y colores frecuentes; la tabla de tallas con medidas (antes en Clientas) y el camino a Mis costos.
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Marca } from '../../shared/schemas/marca.ts'
import { CamposMarca, CamposTallas } from '../components/CamposMarca.tsx'
import TablaMarca from '../components/TablaMarca.tsx'
import { recargarTaller } from '../clientas/taller.ts'
import { api } from '../lib/api.ts'
import { formDe, marcaDe, type FormMarca } from '../lib/marca.ts'

export default function MiTaller() {
  const { t } = useTranslation()
  const [base, setBase] = useState<Partial<Marca> | null>()
  const [f, setF] = useState<FormMarca>(() => formDe(null))
  const [estado, setEstado] = useState<'' | 'guardando' | 'guardado' | 'invalida' | 'error'>('')

  useEffect(() => {
    api.marca().then(
      ({ brand }) => {
        setBase(brand)
        setF(formDe(brand))
      },
      () => setEstado('error'),
    )
  }, [])

  const cambiar = (n: FormMarca) => {
    setF(n)
    setEstado('')
  }
  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    const m = marcaDe(base, f)
    if (!m) return setEstado('invalida')
    setEstado('guardando')
    try {
      const { brand } = await api.guardarMarca(m)
      setBase(brand)
      await recargarTaller()
      setEstado('guardado')
    } catch {
      setEstado('error')
    }
  }

  return (
    <article className="mi-taller">
      <h1>{t('taller.titulo')}</h1>
      <p>{t('taller.intro')}</p>
      {base === undefined && estado !== 'error' ? (
        <p role="status">{t('taller.cargando')}</p>
      ) : (
        <>
          <form className="taller-marca" onSubmit={(e) => void guardar(e)} aria-labelledby="h-taller-marca" noValidate>
            <h2 id="h-taller-marca">{t('taller.paso.marca')}</h2>
            <CamposMarca f={f} set={cambiar} />
            <h2>{t('taller.paso.tallas')}</h2>
            <CamposTallas f={f} set={cambiar} />
            <div className="acciones">
              <button className="btn-etiqueta" disabled={estado === 'guardando'}>{estado === 'guardando' ? t('taller.guardando') : t('taller.guardar')}</button>
            </div>
            <p role="status" className="nota">{estado === 'guardado' ? t('taller.guardado') : ''}</p>
            {estado === 'invalida' && <p className="aviso" data-tipo="error" role="alert">{t('taller.invalida')}</p>}
            {estado === 'error' && <p className="aviso" data-tipo="error" role="alert">{t('taller.error')}</p>}
          </form>
          {base !== undefined && <TablaMarca marca={base ?? {}} guardada={setBase} />}
          <section className="taller-costos" aria-labelledby="h-taller-costos">
            <h2 id="h-taller-costos">{t('taller.paso.tarifas')}</h2>
            <p className="nota">{t('taller.costosNota')}</p>
            <a className="btn-texto" href="#/mis-costos">{t('taller.irCostos')}</a>
          </section>
        </>
      )}
    </article>
  )
}
