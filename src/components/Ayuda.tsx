// Botón "?" de 44 px con una línea de explicación (UI_AUDIT H-02). Popover nativo: se cierra con Esc o tocando fuera.
import { useId, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

export default function Ayuda({ termino, texto }: { termino: string; texto: string }) {
  const { t } = useTranslation()
  const id = `ayuda-${useId().replace(/\W/g, '')}`
  const ancla = { '--ancla': `--${id}` } as CSSProperties // la explicación sale junto a su botón
  return (
    <>
      <button type="button" className="btn-ayuda" style={ancla} popoverTarget={id} aria-label={t('ayuda.que', { termino })}>?</button>
      <span id={id} popover="auto" className="ayuda-pop" style={ancla}>{texto}</span>
    </>
  )
}
