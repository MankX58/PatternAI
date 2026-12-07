// "Quién cose" (UI_AUDIT CO-01): tú sola, con operarias o con un taller satélite. Igual en el asistente y en Mis
// costos. Sola = nómina de 1; con operarias = nómina de 2 o más (el número se pide aquí).
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MisCostos } from '../../shared/schemas/costos.ts'

type Quien = 'sola' | 'operarias' | 'satelite'
const QUIENES: Quien[] = ['sola', 'operarias', 'satelite']

export default function QuienCose({ mc, cambiar, id, leyendaOculta }: { mc: MisCostos; cambiar: (p: Partial<MisCostos>) => void; id: string; leyendaOculta?: boolean }) {
  const { t } = useTranslation()
  // Estado propio: escribir "1" camino de "12" no debe cambiar la opción ni esconder el campo.
  const [quien, setQuien] = useState<Quien>(() => (mc.confeccion === 'satelite' ? 'satelite' : mc.operarias > 1 ? 'operarias' : 'sola'))
  const elegir = (q: Quien) => {
    setQuien(q)
    cambiar(q === 'satelite' ? { confeccion: 'satelite' } : { confeccion: 'nomina', operarias: q === 'sola' ? 1 : Math.max(2, mc.operarias) })
  }
  return (
    <>
      <fieldset className="segmentado segmentado-apila">
        <legend className={leyendaOculta ? 'visualmente-oculto' : undefined}>{t('costos.mis.quien')}</legend>
        {QUIENES.map((q) => (
          <label key={q}>
            <input type="radio" name={`${id}-quien`} checked={quien === q} onChange={() => elegir(q)} />
            <span>{t(`costos.mis.quienes.${q}`)}</span>
          </label>
        ))}
      </fieldset>
      {quien === 'operarias' && (
        <div className="campo">
          <label htmlFor={`${id}-operarias`}>{t('costos.mis.operarias')}</label>
          <input id={`${id}-operarias`} className="medida" type="number" min={1} max={500} step={1} value={mc.operarias}
            onChange={(e) => cambiar({ operarias: Math.min(500, Math.max(1, Math.round(Number(e.target.value)) || 1)) })} />
        </div>
      )}
      {quien === 'satelite' && <p className="nota">{t('costos.mis.sateliteAyuda')}</p>}
    </>
  )
}
