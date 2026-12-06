import { useTranslation } from 'react-i18next'
import type { Procedencia } from '../../shared/schemas/ficha.ts'

/** De dónde salió un dato de la ficha creada desde un preset o una foto; nada si se escribió a mano. */
export default function Origen({ p, aceptar }: { p?: Procedencia; aceptar: () => void }) {
  const { t } = useTranslation()
  if (!p) return null
  return (
    <span className="origen">
      <small className="procedencia" data-procedencia={p}>{t(`editor.procedencia.${p}`)}</small>
      {p === 'ia' && <button type="button" className="btn-aceptar-ia" onClick={aceptar}>{t('editor.aceptarIa')}</button>}
    </span>
  )
}
