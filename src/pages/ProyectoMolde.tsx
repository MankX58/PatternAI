// Molde del proyecto (2i): el molde de una ficha creada desde un preset, con su talla, medidas propias y opciones.
// "Guardar en la ficha" recalcula lo automático (descripción, especificaciones, corte, consumo y el plano del vestido
// de baño) y respeta lo que la usuaria editó a mano.
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Volver from '../components/Volver.tsx'
import presetsJson from '../catalog/presets.json'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import type { Preset } from '../catalog/buscar.ts'
import { plantillaDe } from '../catalog/plantillas.ts'
import type { MoldeGuardado } from '../components/Molde.tsx'
import { actualizarFicha } from '../ficha/desdePreset.ts'
import { ApiError, api } from '../lib/api.ts'
import { componerPlano } from '../ficha/componer.ts'
import { svgAPng } from '../lib/imagen.ts'
import { detallesDe, opcionesDe, planoDe } from '../planos/index.ts'

const Molde = lazy(() => import('../components/Molde.tsx'))
const presets = presetsJson as Preset[]

export default function ProyectoMolde({ id }: { id: string }) {
  const { t } = useTranslation()
  const [doc, setDoc] = useState<FichaDoc>()
  const [falla, setFalla] = useState<'noEncontrada' | 'red'>()
  const rev = useRef(0)

  useEffect(() => {
    api.leer(id).then(
      (f) => {
        rev.current = f.rev
        setDoc(f.doc)
      },
      (e: unknown) => setFalla(e instanceof ApiError && e.status === 404 ? 'noEncontrada' : 'red'),
    )
  }, [id])

  if (falla) return <p className="aviso" data-tipo="error" role="alert">{t(`error.${falla}`)}</p>
  if (!doc) return <p role="status">{t('fichas.cargando')}</p>
  const origen = doc.origen
  const preset = presets.find((p) => p.slug === origen?.preset)
  const volver = <Volver href={`#/fichas/${id}`}>{t('proyecto.volverFicha')}</Volver>
  if (!origen || !preset?.molde) return <>{volver}<p className="aviso">{t('proyecto.sinMolde')}</p></>

  const guardar = async (m: MoldeGuardado) => {
    const pl = planoDe(preset.slug)
    const planoOps = pl && opcionesDe(pl, m.opciones)
    const plano = pl && planoOps && pl.dibujar(planoOps, { marcas: false })
    const nuevo = actualizarFicha(doc, {
      preset, plantilla: plantillaDe(preset.tipo), talla: m.letra, linea: m.linea, medidas: m.propias, ...(m.clienta && { clienta: m.clienta }), ajustes: m.ajustes,
      opciones: { ...preset.ajustes, ...m.opciones }, callouts: plano?.callouts, croquis: pl && plano && pl.croquis(plano.callouts), detalles: pl && planoOps && detallesDe(pl, planoOps, t),
      molde: { corte: m.resultado.corte, piezas: m.resultado.piezas },
      t: (k, o) => t(k, o ?? {}),
    })
    const r = await api.guardar(id, rev.current, nuevo) // 409 si otra pestaña cambió la ficha: lo avisa el Molde
    rev.current = r.rev
    setDoc(nuevo)
    // El plano paramétrico cambia con las opciones, salvo que la usuaria haya subido el suyo; se rearma con sus números y lupas.
    if (plano && doc.procedencia?.plano !== 'usuaria') {
      const png = await svgAPng(plano.svg)
      await api.subirImagen(id, 'plano.base', png)
      await api.subirImagen(id, 'plano', nuevo.croquis ? await componerPlano(png, nuevo.croquis, nuevo.specs.length) : png)
    }
  }

  const linea = origen.linea ?? (preset.publico === 'hombre' ? 'caballero' : 'dama')
  return (
    <article className="proyecto-molde">
      {/* "Volver a la ficha" va en la barra de guardar, abajo (UI_AUDIT M-01). */}
      <h1>{t('proyecto.moldeTitulo', { nombre: origen.nombre })}</h1>
      <p className="nota">{t('proyecto.moldeAyuda')}</p>
      <Suspense fallback={<p role="status">{t('molde.dibujando')}</p>}>
        <Molde preset={preset} inicial={{ tallaId: `${linea}-${origen.talla}`, propias: origen.medidas, opciones: origen.opciones, ...(origen.clienta && { clienta: origen.clienta }), ajustes: origen.ajustes }} guardar={guardar} volverA={`#/fichas/${id}`} />
      </Suspense>
    </article>
  )
}
