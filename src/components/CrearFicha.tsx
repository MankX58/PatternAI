// "Crear ficha con este diseño" (2h): arma la ficha en el navegador (molde del Worker + plantilla + marca),
// la guarda, sube el plano como PNG y abre el editor. Los datos fijos de la marca se piden una sola vez.
import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { marca as esquemaMarca, type Marca } from '../../shared/schemas/marca.ts'
import type { Preset } from '../catalog/buscar.ts'
import { plantillaDe } from '../catalog/plantillas.ts'
import { crearFicha } from '../ficha/crear.ts'
import { fichaDesdePreset } from '../ficha/desdePreset.ts'
import { api } from '../lib/api.ts'
import { authClient, entrar } from '../lib/auth-client.ts'
import { componerPlano } from '../ficha/componer.ts'
import { svgAPng } from '../lib/imagen.ts'
import type { Resultado, ValorOpcion } from '../molde/motor.ts'
import { TALLAS, tallaPorDefecto } from '../molde/tallas.ts'
import { useMolde } from '../molde/useMolde.ts'
import type { Callout } from '../planos/vestido-bano.ts'

interface Props {
  preset: Preset
  /** Opciones elegidas en el plano paramétrico (las mismas del molde). */
  opciones?: Record<string, ValorOpcion>
  callouts?: Callout[]
  detalles?: string[]
  /** Plano paramétrico ya dibujado, sin números (los pone el compositor); si no, se usa el plano fijo del catálogo. */
  planoSvg?: string
}

export default function CrearFicha(props: Props) {
  const [tallaId, setTallaId] = useState(() => tallaPorDefecto(props.preset.publico))
  const talla = TALLAS.find((x) => x.id === tallaId)
  const opciones = useMemo(() => ({ ...props.preset.ajustes, ...props.opciones }), [props.preset.ajustes, props.opciones])
  const panel = { ...props, opciones, tallaId, setTallaId, letra: talla?.letra ?? 'M' }
  return props.preset.molde ? <ConMolde {...panel} medidas={talla?.medidas ?? {}} /> : <Panel {...panel} />
}

type PanelProps = Props & { opciones: Record<string, ValorOpcion>; tallaId: string; setTallaId: (id: string) => void; letra: string; molde?: Resultado; dibujando?: boolean }

function ConMolde({ medidas, ...p }: PanelProps & { medidas: Record<string, number> }) {
  const ajustes = useMemo(() => ({ measurements: medidas, options: p.opciones, sa: 10 }), [medidas, p.opciones])
  const { resultado, cargando } = useMolde(p.preset.slug, ajustes)
  return <Panel {...p} molde={resultado} dibujando={cargando || !resultado} />
}

const lista = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

function Panel({ preset, opciones, callouts, detalles, planoSvg, tallaId, setTallaId, letra, molde, dibujando }: PanelProps) {
  const { t } = useTranslation()
  const { data: session, isPending } = authClient.useSession()
  const [fase, setFase] = useState<'listo' | 'marca' | 'creando'>('listo')
  const [error, setError] = useState<string>()
  const [form, setForm] = useState({ nombre: '', responsable: '', coleccion: '', tallas: 'S, M, L, XL', colores: '' })
  const grupo = TALLAS.find((x) => x.id === tallaId)?.grupo

  const armar = async (m: Marca) => {
    setFase('creando')
    setError(undefined)
    try {
      const doc = fichaDesdePreset({
        preset, plantilla: plantillaDe(preset.tipo), marca: m, talla: letra, opciones, callouts, detalles,
        molde: molde && { corte: molde.corte, piezas: molde.piezas },
        hoy: new Date().toLocaleDateString('sv'), // AAAA-MM-DD en hora local
        t: (k, o) => t(k, o ?? {}),
      })
      const f = await crearFicha(doc, plantillaDe(preset.tipo).prefijo)
      const svg = planoSvg ?? (preset.plano ? await fetch(`/catalog/planos/${preset.slug}.svg`).then((r) => r.text()) : undefined)
      // El dibujo limpio queda como base del compositor y al Excel va con sus números (3c).
      // Sin plano la ficha sirve igual: la usuaria puede subir uno en el editor.
      if (svg)
        await (async () => {
          const png = await svgAPng(svg)
          await api.subirImagen(f.id, 'plano.base', png)
          await api.subirImagen(f.id, 'plano', doc.croquis ? await componerPlano(png, doc.croquis, doc.specs.length) : png)
        })().catch(() => undefined)
      window.location.hash = `#/fichas/${f.id}`
    } catch {
      setError('crear.error')
      setFase('listo')
    }
  }

  const crear = async () => {
    setFase('creando')
    try {
      const { brand } = await api.marca()
      const completa = brand && esquemaMarca.safeParse(brand)
      if (brand?.tallas && completa?.success) return await armar(completa.data)
      setForm((f) => ({ ...f, nombre: brand?.nombre ?? '' }))
      setFase('marca')
    } catch {
      setError('crear.error')
      setFase('listo')
    }
  }

  const guardarMarca = async (e: FormEvent) => {
    e.preventDefault()
    const r = esquemaMarca.safeParse({ ...form, tallas: lista(form.tallas), colores: lista(form.colores) })
    if (!r.success) return setError('crear.marcaInvalida')
    try {
      await api.guardarMarca(r.data)
    } catch {
      return setError('crear.error')
    }
    await armar(r.data)
  }

  return (
    <section className="crear-ficha" aria-labelledby="titulo-crear">
      <h3 id="titulo-crear">{t('crear.titulo')}</h3>
      <p>{t('crear.ayuda')}</p>
      {isPending ? null : !session ? (
        <>
          <p className="nota">{t('crear.sesion')}</p>
          <button type="button" className="btn-etiqueta" onClick={() => void entrar()}>{t('sesion.entrar')}</button>
        </>
      ) : fase === 'marca' ? (
        <form className="marca-form" onSubmit={(e) => void guardarMarca(e)}>
          <h3>{t('crear.marcaTitulo')}</h3>
          <p className="nota">{t('crear.marcaAyuda')}</p>
          <div className="rejilla-campos">
            {(['nombre', 'responsable', 'coleccion'] as const).map((k) => (
              <label className="campo" key={k}>
                <span>{t(`crear.${k}`)}</span>
                <input value={form[k]} maxLength={60} required={k === 'nombre'} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
              </label>
            ))}
            {(['tallas', 'colores'] as const).map((k) => (
              <label className="campo" key={k}>
                <span>{t(`crear.${k}`)}</span>
                <input value={form[k]} maxLength={200} aria-describedby={`ayuda-${k}`} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                <small className="nota" id={`ayuda-${k}`}>{t(`crear.${k}Ayuda`)}</small>
              </label>
            ))}
          </div>
          <button className="btn-etiqueta">{t('crear.guardarYCrear')}</button>
        </form>
      ) : (
        <div className="crear-acciones">
          {preset.molde && (
            <fieldset className="tallas-letras">
              <legend>{t('crear.talla')}</legend>
              {TALLAS.filter((x) => x.grupo === grupo).map((x) => (
                <label key={x.id}>
                  <input type="radio" name="talla-ficha" value={x.id} checked={x.id === tallaId} onChange={() => setTallaId(x.id)} />
                  <span>{x.letra}</span>
                </label>
              ))}
            </fieldset>
          )}
          <button type="button" className="btn-etiqueta" disabled={fase === 'creando' || dibujando} onClick={() => void crear()}>
            {fase === 'creando' ? t('crear.creando') : t('crear.boton')}
          </button>
          {dibujando && fase !== 'creando' && <p className="nota" role="status">{t('crear.esperaMolde')}</p>}
        </div>
      )}
      {error && <p className="aviso" data-tipo="error" role="alert">{t(error)}</p>}
    </section>
  )
}
