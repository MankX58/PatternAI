// Shell liviano: rutas por hash, sesión de Better Auth y páginas cargadas bajo demanda
// (el catálogo del prototipo y FreeSewing pesan; no van en el bundle inicial).
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { authClient, entrar, salir } from './lib/auth-client.ts'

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

function useHash() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const f = () => setHash(window.location.hash)
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return hash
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
  const [, presetSlug, pestana] = /^\/catalogo\/([\w-]+)(?:\/(molde|ficha|pasos))?$/.exec(route) ?? []
  const cuenta = misDatos || misCostos || clientas
  const enFichas = route === '/fichas' || Boolean(fichaId) || cuenta || desdeFoto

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
      <header className="tapete cabecera">
        <a className="marca" href="#/">{t('marca')}</a>
        {/* En móvil esta misma navegación baja a una barra fija con iconos (base.css). */}
        <nav className="nav-principal" aria-label={t('nav.principal')}>
          <a href="#/" aria-current={enFichas ? undefined : 'page'}>
            <Icono d="M12 4a2 2 0 0 1 2 2c0 1-1 1.5-2 2.2V9l9 6.5c.8.6.4 1.5-.5 1.5h-17c-.9 0-1.3-.9-.5-1.5L12 9" />
            <span>{t('nav.catalogo')}</span>
          </a>
          <a href="#/fichas" aria-current={enFichas && !cuenta ? 'page' : undefined}>
            <Icono d="M8 3h8l3 3v15H5V3h3m0 6h8m-8 4h8m-8 4h5" />
            <span>{t('nav.fichas')}</span>
          </a>
        </nav>
        {session ? (
          <Cuenta nombre={session.user.name} correo={session.user.email} activa={cuenta} />
        ) : (
          !isPending && <button className="btn-cabecera" onClick={() => void entrar()}>{t('sesion.entrarCorto')}</button>
        )}
      </header>
      <main className="pagina">
        {!enFichas ? (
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
            {misDatos ? <MisDatos /> : misCostos ? <MisCostos /> : clientas ? <Clientas /> : desdeFoto ? <FichaDesdeFoto /> : fichaId && enMolde ? <ProyectoMolde key={fichaId} id={fichaId} /> : fichaId ? <FichaEditor key={fichaId} id={fichaId} /> : <Fichas />}
          </Suspense>
        )}
      </main>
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
        <a href="#/clientas" onClick={cerrar}>{t('nav.clientas')}</a>
        <a href="#/mis-costos" onClick={cerrar}>{t('nav.misCostos')}</a>
        <a href="#/mis-datos" onClick={cerrar}>{t('nav.misDatos')}</a>
        <button onClick={() => { cerrar(); void salir() }}>{t('sesion.salir')}</button>
      </div>
    </div>
  )
}
