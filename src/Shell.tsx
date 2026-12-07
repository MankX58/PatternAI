// Shell liviano: rutas por hash, sesión de Better Auth y páginas cargadas bajo demanda
// (el catálogo del prototipo y FreeSewing pesan; no van en el bundle inicial).
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { authClient, entrar, salir } from './lib/auth-client.ts'
import { Avisos } from './components/Avisos.tsx'
import NoEncontrada from './components/NoEncontrada.tsx'

const Catalogo = lazy(() => import('./pages/Catalogo.tsx'))
const PresetDetalle = lazy(() => import('./pages/PresetDetalle.tsx'))
const Prototipo = lazy(() => import('./pages/Prototipo.tsx'))
const Fichas = lazy(() => import('./pages/Fichas.tsx'))
const FichaEditor = lazy(() => import('./pages/FichaEditor.tsx'))
const ProyectoMolde = lazy(() => import('./pages/ProyectoMolde.tsx'))
const MisDatos = lazy(() => import('./pages/MisDatos.tsx'))
const MisCostos = lazy(() => import('./pages/MisCostos.tsx'))
const Clientas = lazy(() => import('./pages/Clientas.tsx'))
const Revision = lazy(() => import('./pages/Revision.tsx'))
const FichaDesdeFoto = lazy(() => import('./pages/FichaDesdeFoto.tsx'))
const MiTaller = lazy(() => import('./pages/MiTaller.tsx'))
const Bienvenida = lazy(() => import('./pages/Bienvenida.tsx'))

function useHash() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const f = () => setHash(window.location.hash)
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return hash
}

/** Título del documento = el h1 de la página (o su data-titulo); al cambiar de ruta, el foco pasa al h1 para que el
 *  lector de pantalla anuncie la página nueva (UI_AUDIT G-01). Si el h1 es el mismo (pestañas del diseño), no se mueve. */
function useTituloYFoco(route: string) {
  const previa = useRef(route)
  const ultimoH1 = useRef<Element | null>(null)
  useEffect(() => {
    const main = document.getElementById('contenido')
    if (!main) return
    const nueva = previa.current !== route
    previa.current = route
    // Después de la primera ruta, la entrada animada de las páginas ya no se repite (G-11).
    if (nueva) document.documentElement.setAttribute('data-navegado', '')
    let enfocado = !nueva
    const poner = () => {
      const h1 = main.querySelector('h1')
      const texto = h1 ? (h1.getAttribute('data-titulo') ?? h1.textContent ?? '').replace(/\s+/g, ' ').trim() : ''
      document.title = texto ? `${texto} – ConfeccIA` : 'ConfeccIA'
      if (!h1 || enfocado) return
      enfocado = true
      if (h1 === ultimoH1.current) return
      ultimoH1.current = h1
      if (!(h1 instanceof HTMLElement) || main.contains(document.activeElement)) return
      h1.tabIndex = -1
      h1.focus({ preventScroll: true })
    }
    poner()
    const obs = new MutationObserver(poner)
    obs.observe(main, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-titulo'] })
    return () => obs.disconnect()
  }, [route])
}

export function Shell() {
  const { t } = useTranslation()
  const route = useHash().replace(/^#/, '') || '/'
  const { data: session, isPending } = authClient.useSession()
  const desdeFoto = route === '/fichas/foto'
  const [, fichaId, enMolde] = (!desdeFoto && /^\/fichas\/([\w-]+)(\/molde)?$/.exec(route)) || []
  const misDatos = route === '/mis-datos'
  const misCostos = route === '/mis-costos'
  const clientas = route === '/clientas'
  const miTaller = route === '/mi-taller'
  const bienvenida = route === '/bienvenida'
  useTituloYFoco(route)
  const [, presetSlug, pestana] = /^\/catalogo\/([\w-]+)(?:\/(molde|ficha|pasos))?$/.exec(route) ?? []
  const cuenta = misDatos || misCostos || miTaller || bienvenida
  const enFichas = route === '/fichas' || Boolean(fichaId) || cuenta || clientas || desdeFoto
  const conocida = enFichas || route === '/' || route === '/revision' || Boolean(presetSlug)

  if (route === '/prototipo') {
    const user = session ? { sub: session.user.id, name: session.user.name, email: session.user.email, picture: session.user.image } : undefined
    return (
      <Suspense fallback={null}>
        <Prototipo user={user} login={entrar} logout={salir} />
      </Suspense>
    )
  }

  return (
    <>
      <a className="saltar" href="#contenido" onClick={(e) => { e.preventDefault(); document.getElementById('contenido')?.focus() }}>{t('nav.saltar')}</a>
      <header className="tapete cabecera">
        <a className="marca" href="#/">{t('marca')}</a>
        {/* En móvil esta misma navegación baja a una barra fija con iconos (base.css). */}
        <nav className="nav-principal" aria-label={t('nav.principal')}>
          <a href="#/" aria-current={enFichas ? undefined : 'page'}>
            <Icono d="M12 4a2 2 0 0 1 2 2c0 1-1 1.5-2 2.2V9l9 6.5c.8.6.4 1.5-.5 1.5h-17c-.9 0-1.3-.9-.5-1.5L12 9" />
            <span>{t('nav.catalogo')}</span>
          </a>
          <a href="#/fichas" aria-current={enFichas && !cuenta && !clientas ? 'page' : undefined}>
            <Icono d="M8 3h8l3 3v15H5V3h3m0 6h8m-8 4h8m-8 4h5" />
            <span>{t('nav.fichas')}</span>
          </a>
          <a href="#/clientas" aria-current={clientas ? 'page' : undefined}>
            <Icono d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10c0-4 3-6 7-6s7 2 7 6m1-10a3.5 3.5 0 1 0 0-7M22 21c0-3-1.5-5-4.5-5.7" />
            <span>{t('nav.clientasCorto')}</span>
          </a>
        </nav>
        <Tema />
        {session ? (
          <Cuenta nombre={session.user.name} correo={session.user.email} activa={cuenta} />
        ) : (
          !isPending && <button className="btn-cabecera" onClick={() => void entrar()}>{t('sesion.entrarCorto')}</button>
        )}
      </header>
      <main className="pagina" id="contenido" tabIndex={-1}>
        {!conocida ? (
          <NoEncontrada />
        ) : !enFichas ? (
          <Suspense fallback={null}>{route === '/revision' ? <Revision /> : presetSlug ? <PresetDetalle key={presetSlug} slug={presetSlug} pestana={pestana as 'molde' | 'ficha' | 'pasos' | undefined} /> : <Catalogo />}</Suspense>
        ) : isPending ? (
          <p role="status">{t('sesion.cargando')}</p>
        ) : !session ? (
          <section className="pide-sesion">
            <h1>{t('sesion.titulo')}</h1>
            <p>{t('sesion.pide')}</p>
            <button className="btn-etiqueta" onClick={() => void entrar()}>{t('sesion.entrar')}</button>
          </section>
        ) : (
          <Suspense fallback={<p role="status">{t('fichas.cargando')}</p>}>
            {misDatos ? <MisDatos /> : misCostos ? <MisCostos /> : miTaller ? <MiTaller /> : bienvenida ? <Bienvenida /> : clientas ? <Clientas /> : desdeFoto ? <FichaDesdeFoto /> : fichaId && enMolde ? <ProyectoMolde key={fichaId} id={fichaId} /> : fichaId ? <FichaEditor key={fichaId} id={fichaId} /> : <Fichas />}
          </Suspense>
        )}
      </main>
      <Avisos />
    </>
  )
}

const Icono = ({ d }: { d: string }) => (
  <svg className="icono" viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
)

/** Botón con la inicial que abre el menú de cuenta (popover nativo: se cierra con Esc o al tocar fuera). */
function Cuenta({ nombre, correo, activa }: { nombre: string; correo: string; activa: boolean }) {
  const { t } = useTranslation()
  const menu = useRef<HTMLDivElement>(null)
  const cerrar = () => menu.current?.hidePopover()
  return (
    <div className="cuenta">
      <button className="cuenta-boton" popoverTarget="menu-cuenta" aria-current={activa ? 'page' : undefined}>
        <span className="cuenta-inicial" aria-hidden="true">{nombre.trim().charAt(0).toUpperCase() || '?'}</span>
        <span className="cuenta-nombre">{nombre}</span>
        <span className="visualmente-oculto">{t('nav.cuenta')}</span>
      </button>
      <div id="menu-cuenta" className="menu-cuenta" popover="auto" ref={menu}>
        <p className="menu-cuenta-quien">
          <strong>{nombre}</strong>
          <small>{correo}</small>
        </p>
        <a href="#/mi-taller" onClick={cerrar}>{t('nav.miTaller')}</a>
        <a href="#/mis-costos" onClick={cerrar}>{t('nav.misCostos')}</a>
        <a href="#/mis-datos" onClick={cerrar}>{t('nav.misDatos')}</a>
        <button onClick={() => { cerrar(); void salir() }}>{t('sesion.salir')}</button>
      </div>
    </div>
  )
}

type Tema = 'sistema' | 'claro' | 'oscuro'
const CLAVE_TEMA = 'confeccia:tema'

function aplicarTema(x: Tema) {
  try {
    if (x === 'sistema') localStorage.removeItem(CLAVE_TEMA)
    else localStorage.setItem(CLAVE_TEMA, x)
  } catch {
    // sin almacenamiento: vale para esta visita
  }
  const raiz = document.documentElement
  if (x === 'sistema') raiz.removeAttribute('data-theme')
  else raiz.setAttribute('data-theme', x)
}

/** Claro, oscuro o como el teléfono (UI_AUDIT S-09). index.html lo aplica antes de pintar para que no parpadee. */
function Tema() {
  const { t } = useTranslation()
  const [tema, setTema] = useState<Tema>(() => (document.documentElement.dataset.theme as Tema | undefined) ?? 'sistema')
  const menu = useRef<HTMLDivElement>(null)
  const elegir = (x: Tema) => {
    setTema(x)
    aplicarTema(x)
    menu.current?.hidePopover()
  }
  return (
    <div className="tema">
      <button className="tema-boton" popoverTarget="menu-tema" aria-label={t('tema.titulo')}>
        <svg className="icono" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" /></svg>
      </button>
      <div id="menu-tema" className="menu-cuenta" popover="auto" ref={menu}>
        <p className="menu-cuenta-quien"><strong>{t('tema.titulo')}</strong></p>
        {(['sistema', 'claro', 'oscuro'] as const).map((x) => (
          <button key={x} aria-pressed={tema === x} onClick={() => elegir(x)}>{t(`tema.${x}`)}</button>
        ))}
      </div>
    </div>
  )
}
