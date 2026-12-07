// Ficha desde una foto o boceto de la prenda (3d). Los colores salen de la foto sin IA. Con la confirmación de que no
// aparece ninguna clienta (PLAN §10, fila 12), Gemini propone tipo, diseño, descripción, especificaciones con su punto
// y lupas; cada sugerencia se ve sobre la foto y se deja o se quita con un clic. Sin IA la ficha sale igual.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import Volver from '../components/Volver.tsx'
import { AVIOS_SIN_PRECIO, type AnalisisFoto } from '../../shared/schemas/analisis.ts'
import type { Marca } from '../../shared/schemas/marca.ts'
import presetsJson from '../catalog/presets.json'
import type { Preset } from '../catalog/buscar.ts'
import { plantillaDe } from '../catalog/plantillas.ts'
import { TABLA } from '../costos/tabla.ts'
import { coloresDeImagen } from '../ficha/colores.ts'
import { crearFicha } from '../ficha/crear.ts'
import { componerPlano } from '../ficha/componer.ts'
import { croquisDeIa, fichaDesdeFoto } from '../ficha/desdeFoto.ts'
import { ApiError, api } from '../lib/api.ts'
import { reencodar } from '../lib/imagen.ts'
import { separar } from '../lib/separar.ts'
import { nombreDeHex } from '../ficha/colorCss.ts'

const PRESETS = presetsJson as Preset[]
const TIPOS = [...new Set(PRESETS.map((p) => p.tipo))]
/** El dibujo técnico si lo hay; si no, la miniatura del molde (como en el catálogo). */
/** Lado mayor de la imagen que va a la IA (3i): basta para ver costuras y herrajes y pesa ~4 veces menos que la de la ficha. */
const LADO_IA = 1024
const nombreDe = (id: string) => TABLA.items.find((i) => i.id === id)?.nombre ?? AVIOS_SIN_PRECIO[id] ?? id
const lamina = (p: Preset) => (p.plano ? `/catalog/planos/${p.slug}.svg` : `/catalog/${p.slug}.svg`)

interface Foto {
  blob: Blob
  url: string
  aspecto: number
  hex: string[]
}

/** Colores de la foto en un lienzo pequeño (rápido y suficiente para k-medias). */
async function leerFoto(blob: Blob): Promise<Foto> {
  const bmp = await createImageBitmap(blob)
  const ancho = 96
  const alto = Math.max(1, Math.round((bmp.height / bmp.width) * ancho))
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('sin canvas')
  ctx.drawImage(bmp, 0, 0, ancho, alto)
  const aspecto = bmp.height / bmp.width
  bmp.close()
  return { blob, url: URL.createObjectURL(blob), aspecto, hex: coloresDeImagen(ctx.getImageData(0, 0, ancho, alto).data, ancho, alto) }
}

type Usar = { descripcion: boolean; colores: boolean; tela: boolean; specs: boolean[]; lupas: boolean[]; avios: boolean[]; procesos: boolean[] }
type Lista = 'specs' | 'lupas' | 'avios' | 'procesos'

export default function FichaDesdeFoto() {
  const { t } = useTranslation()
  const [foto, setFoto] = useState<Foto>()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState<string>()
  const [confirmo, setConfirmo] = useState(false)
  const [estado, setEstado] = useState<'listo' | 'analizando' | 'creando'>('listo')
  const [ia, setIa] = useState<AnalisisFoto>()
  const [usar, setUsar] = useState<Usar>({ descripcion: true, colores: true, tela: true, specs: [], lupas: [], avios: [], procesos: [] })
  const [tipo, setTipo] = useState('')
  const [slug, setSlug] = useState('')

  useEffect(() => () => void (foto && URL.revokeObjectURL(foto.url)), [foto])

  const elegir = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(undefined)
    try {
      setFoto(await leerFoto(await reencodar(file)))
      setIa(undefined)
      setConfirmo(false)
    } catch {
      setError('error.imagen')
    }
  }

  const analizar = async () => {
    if (!foto) return
    setEstado('analizando')
    setError(undefined)
    try {
      const { analisis } = await api.analizarFoto(await reencodar(foto.blob, LADO_IA), foto.hex)
      setIa(analisis)
      const todas = (l: unknown[]) => l.map(() => true)
      setUsar({ descripcion: true, colores: true, tela: true, specs: todas(analisis.specs), lupas: todas(analisis.lupas), avios: todas(analisis.avios), procesos: todas(analisis.procesos) })
      setTipo(analisis.tipo)
      setSlug(analisis.preset ?? '')
    } catch (e) {
      const code = e instanceof ApiError ? (e.body as { error?: string } | null)?.error : undefined
      setError(['ai_quota', 'ai_not_configured', 'too_large'].includes(code ?? '') ? `foto.error.${code}` : 'foto.error.ai')
    }
    setEstado('listo')
  }

  /** La propuesta con solo lo que la usuaria dejó marcado. */
  const elegido = useMemo<AnalisisFoto | null>(
    () =>
      ia
        ? {
            ...ia,
            descripcion: usar.descripcion ? ia.descripcion : '',
            specs: ia.specs.filter((_, i) => usar.specs[i]),
            lupas: ia.lupas.filter((_, i) => usar.lupas[i]),
            tela: usar.tela ? ia.tela : null,
            avios: ia.avios.filter((_, i) => usar.avios[i]),
            procesos: ia.procesos.filter((_, i) => usar.procesos[i]),
          }
        : null,
    [ia, usar],
  )
  const croquis = useMemo(() => (elegido && foto ? croquisDeIa(elegido, foto.aspecto) : undefined), [elegido, foto])
  // Lo que sugirió la IA va primero.
  const parecidos = PRESETS.filter((p) => p.tipo === tipo).sort((a, b) => Number(b.slug === ia?.preset) - Number(a.slug === ia?.preset))
  const elegidoPreset = PRESETS.find((p) => p.slug === slug)

  const crear = async () => {
    if (!foto || !tipo) return
    setEstado('creando')
    setError(undefined)
    try {
      const { brand } = await api.marca()
      const marca: Marca = { nombre: brand?.nombre ?? '', responsable: brand?.responsable ?? '', coleccion: brand?.coleccion ?? '', tallas: brand?.tallas ?? ['S', 'M', 'L'], colores: brand?.colores ?? [] }
      // Sin nombre de la IA, el más parecido de la tabla de colores (UI_AUDIT FO-03); se corrige en el editor.
      const colores = foto.hex.map((hex, i) => {
        const deIa = (usar.colores && ia?.colores[i]?.nombre) || ''
        return { hex, nombre: deIa || nombreDeHex(hex), deIa: Boolean(deIa) }
      })
      const preset = PRESETS.find((p) => p.slug === slug)
      const doc = fichaDesdeFoto({
        ia: elegido, plantilla: plantillaDe(tipo), preset, marca, colores, aspecto: foto.aspecto,
        hoy: new Date().toLocaleDateString('sv'), t: (k, o) => t(k, o ?? {}), tabla: TABLA,
      })
      const f = await crearFicha(doc, plantillaDe(tipo).prefijo)
      // La foto es el dibujo base; al Excel va con los números y las lupas.
      await api.subirImagen(f.id, 'plano.base', foto.blob)
      await api.subirImagen(f.id, 'plano', doc.croquis?.callouts.length || doc.croquis?.lupas.length ? await componerPlano(foto.blob, doc.croquis, doc.specs.length) : foto.blob)
      window.location.hash = `#/fichas/${f.id}`
    } catch {
      setError('foto.error.crear')
      setEstado('listo')
    }
  }

  const errorIa = error?.startsWith('foto.error.') && error !== 'foto.error.crear' ? error : undefined
  const sinIa = error === 'foto.error.ai_not_configured'
  const marcar = (k: Lista, i: number) => setUsar((u) => ({ ...u, [k]: u[k].map((v, j) => (j === i ? !v : v)) }))
  const pct = (v: number) => `${v * 100}%`

  return (
    <article className="foto-ficha">
      <Volver href="#/fichas">{t('editor.volver')}</Volver>
      <h1>{t('foto.titulo')}</h1>
      <p className="nota">{t('foto.ayuda')}</p>
      {/* Los errores de la IA y de crear van junto a su botón (UI_AUDIT FO-02); aquí, solo el de la foto. */}
      {error && !error.startsWith('foto.error.') && <p className="aviso" data-tipo="error" role="alert">{t(error)}</p>}

      <div className="mesa-ficha">
        <div className="mesa-ficha-dibujo">
          {foto ? (
            <figure className="croquis foto-vista">
              <img src={foto.url} alt={t('foto.alt')} />
              {croquis?.lupas.map((l) => (
                <span key={l.letra} className="foto-lupa" style={{ left: pct(l.x), top: pct(l.y), width: pct(2 * l.r * Math.min(1, foto.aspecto)) }} aria-hidden="true">
                  <b>{l.letra}</b>
                </span>
              ))}
              {separar(croquis?.callouts ?? [], 0.06).map((c) => (
                <span key={c.n} className="foto-alfiler" style={{ left: pct(c.x), top: pct(c.y), '--i': c.n } as CSSProperties} aria-hidden="true">{c.n}</span>
              ))}
            </figure>
          ) : (
            <label className="foto-vacia tapete">
              <input type="file" accept="image/png,image/jpeg,image/webp" capture="environment" onChange={(e) => void elegir(e)} />
              <strong>{t('foto.elegir')}</strong>
              <span className="nota">{t('foto.elegirAyuda')}</span>
            </label>
          )}
          {foto && (
            <label className="btn-herramienta foto-otra">
              <input type="file" accept="image/png,image/jpeg,image/webp" capture="environment" className="visualmente-oculto" onChange={(e) => void elegir(e)} />
              {t('foto.otra')}
            </label>
          )}
        </div>

        <aside className="mesa-ficha-panel" aria-label={t('foto.panel')}>
          <h2>{t('foto.colores')}</h2>
          {foto ? (
            foto.hex.length ? (
              <ul className="foto-muestras">
                {foto.hex.map((h, i) => (
                  <li key={h}>
                    <span className="foto-muestra" style={{ background: h }} />
                    <span>{(usar.colores && ia?.colores[i]?.nombre) || t('foto.aprox', { nombre: nombreDeHex(h) })}</span>
                    <code>{h.toUpperCase()}</code>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nota">{t('foto.sinColores')}</p>
            )
          ) : (
            <p className="nota">{t('foto.coloresAyuda')}</p>
          )}

          {foto && !ia && (
            <section className="foto-ia" aria-labelledby="titulo-ia">
              <h2 id="titulo-ia">{t('foto.iaTitulo')}</h2>
              <p className="nota">{t('foto.iaAviso')}</p>
              <label className="casilla">
                <input type="checkbox" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} />
                <span>{t('foto.confirmo')}</span>
              </label>
              {/* La IA es una opción: el botón principal de la página es "Crear ficha" (UI_AUDIT FO-01). */}
              <button type="button" className="btn-herramienta" disabled={!confirmo || estado !== 'listo' || sinIa} aria-describedby={sinIa ? 'error-ia' : undefined} onClick={() => void analizar()}>
                {estado === 'analizando' ? t('foto.analizando') : t('foto.analizar')}
              </button>
              {estado === 'analizando' && <p className="nota" role="status">{t('foto.espera')}</p>}
              {errorIa && <p className="aviso" data-tipo="error" role="alert" id="error-ia">{t(errorIa)}</p>}
            </section>
          )}

          {ia && (
            <section className="foto-sugerencias" aria-labelledby="titulo-sug">
              <h2 id="titulo-sug">{t('foto.sugerencias')}</h2>
              <p className="nota">{t('foto.sugerenciasAyuda')}</p>
              <label className="casilla">
                <input type="checkbox" checked={usar.descripcion} onChange={() => setUsar((u) => ({ ...u, descripcion: !u.descripcion }))} />
                <span><b>{t('foto.descripcion')}</b> {ia.descripcion}</span>
              </label>
              {ia.specs.map((s, i) => (
                <label className="casilla" key={i}>
                  <input type="checkbox" checked={usar.specs[i] ?? false} onChange={() => marcar('specs', i)} />
                  <span><b>{s.label}:</b> {s.text}</span>
                </label>
              ))}
              {ia.lupas.map((l, i) => (
                <label className="casilla" key={`l${i}`}>
                  <input type="checkbox" checked={usar.lupas[i] ?? false} onChange={() => marcar('lupas', i)} />
                  <span><b>{t('foto.lupa')}</b> {l.texto}</span>
                </label>
              ))}
              {ia.tela && (
                <label className="casilla">
                  <input type="checkbox" checked={usar.tela} onChange={() => setUsar((u) => ({ ...u, tela: !u.tela }))} />
                  <span><b>{t('foto.tela')}</b> {nombreDe(ia.tela)}</span>
                </label>
              )}
              {ia.avios.map((a, i) => (
                <label className="casilla" key={`a${i}`}>
                  <input type="checkbox" checked={usar.avios[i] ?? false} onChange={() => marcar('avios', i)} />
                  <span><b>{t('foto.avio')}</b> {nombreDe(a.id)}{a.cantidad ? ` × ${a.cantidad}` : ''}</span>
                </label>
              ))}
              {ia.procesos.map((id, i) => (
                <label className="casilla" key={`p${i}`}>
                  <input type="checkbox" checked={usar.procesos[i] ?? false} onChange={() => marcar('procesos', i)} />
                  <span><b>{t('foto.proceso')}</b> {nombreDe(id)}</span>
                </label>
              ))}
              {ia.colores.some((c) => c.nombre) && (
                <label className="casilla">
                  <input type="checkbox" checked={usar.colores} onChange={() => setUsar((u) => ({ ...u, colores: !u.colores }))} />
                  <span><b>{t('foto.nombresColores')}</b> {ia.colores.map((c) => c.nombre).filter(Boolean).join(', ')}</span>
                </label>
              )}
            </section>
          )}

          {foto && (
            <section className="crear-ficha" aria-labelledby="titulo-crear-foto">
              <h3 id="titulo-crear-foto">{t('foto.crearTitulo')}</h3>
              <label className="campo">
                <span>{t('foto.tipo')}</span>
                <select value={tipo} onChange={(e) => (setTipo(e.target.value), setSlug(''))}>
                  <option value="">{t('foto.elegirTipo')}</option>
                  {TIPOS.map((x) => <option key={x} value={x}>{t(`catalogo.tipo.${x}`)}</option>)}
                </select>
              </label>
              {parecidos.length > 0 && (
                <div className="campo">
                  <span id="titulo-diseno">{t('foto.diseno')}</span>
                  <button type="button" className="diseno-elegido" aria-describedby="titulo-diseno ayuda-diseno" onClick={() => dialogo.current?.showModal()}>
                    {elegidoPreset ? <img src={lamina(elegidoPreset)} alt="" /> : <span className="diseno-ninguno" aria-hidden="true" />}
                    <span>
                      <b id="nombre-diseno">{elegidoPreset?.nombre ?? t('foto.ninguno')}</b>
                      {elegidoPreset && elegidoPreset.slug === ia?.preset && <small className="procedencia" data-procedencia="ia">{t('editor.procedencia.ia')}</small>}
                      <small id="ver-disenos" className="diseno-cambiar">{t('foto.verDisenos', { count: parecidos.length })}</small>
                    </span>
                  </button>
                  <small className="nota" id="ayuda-diseno">{t('foto.disenoAyuda')}</small>
                </div>
              )}
              <button type="button" className="btn-etiqueta" disabled={!tipo || estado !== 'listo'} aria-describedby={tipo ? undefined : 'falta-tipo'} onClick={() => void crear()}>
                {estado === 'creando' ? t('foto.creando') : ia ? t('foto.crear') : t('foto.crearSinIa')}
              </button>
              {!tipo && <small className="nota" id="falta-tipo">{t('foto.faltaTipo')}</small>}
              {error === 'foto.error.crear' && <p className="aviso" data-tipo="error" role="alert">{t(error)}</p>}
            </section>
          )}
        </aside>
      </div>

      {/* Elegir el diseño mirando: la foto al lado de cada diseño del mismo tipo, con su dibujo. Un clic elige y cierra. */}
      <dialog ref={dialogo} className="dialogo-disenos" aria-labelledby="titulo-dialogo-disenos">
        <header>
          <h2 id="titulo-dialogo-disenos">{t('foto.elegirDiseno')}</h2>
          <button type="button" className="btn-cerrar" aria-label={t('foto.cerrar')} onClick={() => dialogo.current?.close()}>×</button>
        </header>
        <div className="dialogo-cuerpo">
          {foto && (
            <figure className="dialogo-foto">
              <img src={foto.url} alt={t('foto.alt')} />
              <figcaption>{t('foto.tuFoto')}</figcaption>
            </figure>
          )}
          <fieldset className="disenos-rejilla">
            <legend className="visualmente-oculto">{t('foto.diseno')}</legend>
            {[...parecidos, undefined].map((p) => (
              <label key={p?.slug ?? ''} className="diseno-opcion">
                <input type="radio" name="diseno-parecido" value={p?.slug ?? ''} checked={slug === (p?.slug ?? '')}
                  onChange={() => setSlug(p?.slug ?? '')} onClick={() => dialogo.current?.close()} />
                {p ? <img src={lamina(p)} alt="" loading="lazy" /> : <span className="diseno-ninguno" aria-hidden="true" />}
                <span className="diseno-nombre">{p?.nombre ?? t('foto.ninguno')}</span>
                {p && p.slug === ia?.preset && <small className="procedencia" data-procedencia="ia">{t('editor.procedencia.ia')}</small>}
              </label>
            ))}
          </fieldset>
        </div>
      </dialog>
    </article>
  )
}
