// Shell liviano: rutas por hash, sesión de Better Auth y páginas cargadas bajo demanda
// (el catálogo del prototipo y FreeSewing pesan; no van en el bundle inicial).
import { Suspense, lazy, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { authClient, entrar, salir } from './lib/auth-client.ts'

const Catalogo = lazy(() => import('./pages/Catalogo.tsx'))
const PresetDetalle = lazy(() => import('./pages/PresetDetalle.tsx'))
const Prototipo = lazy(() => import('./pages/Prototipo.tsx'))
const Fichas = lazy(() => import('./pages/Fichas.tsx'))
const FichaEditor = lazy(() => import('./pages/FichaEditor.tsx'))
const ProyectoMolde = lazy(() => import('./pages/ProyectoMolde.tsx'))
const MisDatos = lazy(() => import('./pages/MisDatos.tsx'))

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
  const [, fichaId, enMolde] = /^\/fichas\/([\w-]+)(\/molde)?$/.exec(route) ?? []
  const misDatos = route === '/mis-datos'
  const [, presetSlug, pestana] = /^\/catalogo\/([\w-]+)(?:\/(molde|ficha|pasos))?$/.exec(route) ?? []
  const enFichas = route === '/fichas' || Boolean(fichaId) || misDatos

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
        <nav aria-label={t('nav.principal')}>
          <a href="#/" aria-current={enFichas ? undefined : 'page'}>{t('nav.catalogo')}</a>
          <a href="#/fichas" aria-current={enFichas && !misDatos ? 'page' : undefined}>{t('nav.fichas')}</a>
        </nav>
        {session && (
          <div className="cuenta">
            <span>{session.user.name}</span>
            <a className="btn-texto" href="#/mis-datos" aria-current={misDatos ? 'page' : undefined}>{t('nav.misDatos')}</a>
            <button className="btn-texto" onClick={() => void salir()}>{t('sesion.salir')}</button>
          </div>
        )}
      </header>
      <main className="pagina">
        {!enFichas ? (
          <Suspense fallback={null}>{presetSlug ? <PresetDetalle key={presetSlug} slug={presetSlug} pestana={pestana as 'molde' | 'ficha' | 'pasos' | undefined} /> : <Catalogo />}</Suspense>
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
            {misDatos ? <MisDatos /> : fichaId && enMolde ? <ProyectoMolde key={fichaId} id={fichaId} /> : fichaId ? <FichaEditor key={fichaId} id={fichaId} /> : <Fichas />}
          </Suspense>
        )}
      </main>
    </>
  )
}
