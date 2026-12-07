// Región de avisos (aria-live, con "Deshacer") y ventana de confirmar (<dialog> nativo: contiene el foco, Esc cancela
// y el foco empieza en "Cancelar"). La lógica está en src/lib/avisos.ts.
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { avisosActuales, preguntaActual, quitarAviso, suscribir } from '../lib/avisos.ts'

export function Avisos() {
  const { t } = useTranslation()
  const lista = useSyncExternalStore(suscribir, avisosActuales)
  const p = useSyncExternalStore(suscribir, preguntaActual)
  const dialogo = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialogo.current
    if (p && d && !d.open) d.showModal()
    if (!p && d?.open) d.close()
  }, [p])

  return (
    <>
      <div className="avisos" aria-live="polite">
        {lista.map((a) => (
          <p className="aviso-flotante" key={a.id}>
            <span>{a.texto}</span>
            {a.deshacer && (
              <button type="button" className="btn-texto" onClick={() => { a.deshacer?.(); quitarAviso(a.id) }}>
                {a.etiqueta ?? t('avisos.deshacer')}
              </button>
            )}
            <button type="button" className="btn-icono" aria-label={t('avisos.cerrar')} onClick={() => quitarAviso(a.id)}>×</button>
          </p>
        ))}
      </div>
      <dialog ref={dialogo} className="confirmar" aria-labelledby="confirmar-titulo" aria-describedby="confirmar-texto" onClose={() => preguntaActual()?.responder(false)}>
        {p && (
          <>
            <h2 id="confirmar-titulo">{p.titulo}</h2>
            <p id="confirmar-texto">{p.texto}</p>
            <div className="acciones">
              <button type="button" className="btn-texto" autoFocus onClick={() => p.responder(false)}>{t('confirmar.cancelar')}</button>
              <button type="button" className="btn-etiqueta" data-variante="peligro" onClick={() => p.responder(true)}>{p.boton}</button>
            </div>
          </>
        )}
      </dialog>
    </>
  )
}
