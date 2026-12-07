// Cruceta táctil (UI_AUDIT G-05): mueve lo elegido sin arrastrar, con botones de 44 px. Cada botón hace lo mismo
// que la flecha del teclado; `alMover` recibe la dirección en pantalla (−1, 0 o 1).
import { useTranslation } from 'react-i18next'

const FLECHAS = [['arriba', 0, -1, '↑'], ['izquierda', -1, 0, '←'], ['abajo', 0, 1, '↓'], ['derecha', 1, 0, '→']] as const

export default function Cruceta({ etiqueta, alMover }: { etiqueta: string; alMover: (dx: number, dy: number) => void }) {
  const { t } = useTranslation()
  return (
    <div className="cruceta-fila">
      <span>{etiqueta}</span>
      <div className="cruceta" role="group" aria-label={etiqueta}>
        {FLECHAS.map(([k, dx, dy, s]) => (
          <button key={k} type="button" className={`cruceta-${k}`} aria-label={t(`cruceta.${k}`)} onClick={() => alMover(dx, dy)}>{s}</button>
        ))}
      </div>
    </div>
  )
}
