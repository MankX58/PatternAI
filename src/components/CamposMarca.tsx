// Campos de la marca, compartidos por el asistente "Arma tu taller" y Mi taller (UI_AUDIT U-01): nombre,
// responsable y colección; tallas que produce (XS a 3XL o las suyas) y hasta 3 colores frecuentes.
import { useTranslation } from 'react-i18next'
import { colorCss } from '../ficha/colorCss.ts'
import type { FormMarca } from '../lib/marca.ts'

const LETRAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']

export function CamposMarca({ f, set }: { f: FormMarca; set: (f: FormMarca) => void }) {
  const { t } = useTranslation()
  return (
    <div className="rejilla-campos">
      {(['nombre', 'responsable', 'coleccion'] as const).map((k) => (
        <label className="campo" key={k}>
          <span>{t(`taller.${k}`)}</span>
          <input value={f[k]} maxLength={60} autoComplete={k === 'responsable' ? 'name' : 'off'} onChange={(e) => set({ ...f, [k]: e.target.value })} />
        </label>
      ))}
    </div>
  )
}

export function CamposTallas({ f, set }: { f: FormMarca; set: (f: FormMarca) => void }) {
  const { t } = useTranslation()
  const otras = f.tallas.filter((x) => !LETRAS.includes(x))
  // Las estándar en su orden y luego las propias, como las escribió.
  const tallas = (letras: string[], propias: string[]) => set({ ...f, tallas: [...LETRAS.filter((x) => letras.includes(x)), ...propias] })
  const colores = [0, 1, 2].map((i) => f.colores[i] ?? '')
  return (
    <>
      <fieldset className="tallas-letras tallas-marca">
        <legend>{t('taller.tallas')}</legend>
        {LETRAS.map((x) => (
          <label key={x}>
            <input type="checkbox" checked={f.tallas.includes(x)} onChange={(e) => tallas(e.target.checked ? [...f.tallas, x] : f.tallas.filter((y) => y !== x), otras)} />
            <span>{x}</span>
          </label>
        ))}
      </fieldset>
      <label className="campo">
        <span>{t('taller.otrasTallas')}</span>
        <input value={otras.join(', ')} maxLength={80} aria-describedby="ayuda-otras-tallas"
          onChange={(e) => tallas(f.tallas, e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} />
        <small className="nota" id="ayuda-otras-tallas">{t('taller.otrasTallasAyuda')}</small>
      </label>
      {f.tallas.length > 7 && <p className="aviso" data-tipo="error" role="alert">{t('taller.muchasTallas')}</p>}
      <fieldset className="colores-marca">
        <legend>{t('taller.colores')}</legend>
        <p className="nota">{t('taller.coloresAyuda')}</p>
        {colores.map((c, i) => (
          <label className="campo campo-color" key={i}>
            <span>{t('taller.color', { n: i + 1 })}</span>
            <span className="muestra-color">
              <i aria-hidden="true" data-sin-color={colorCss(c, '') ? undefined : true} style={{ background: colorCss(c, '') ?? undefined }} />
              <input value={c} maxLength={40} onChange={(e) => set({ ...f, colores: colores.map((x, j) => (j === i ? e.target.value : x)) })} />
            </span>
          </label>
        ))}
      </fieldset>
    </>
  )
}
