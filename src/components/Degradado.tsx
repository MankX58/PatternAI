// Tela base en degradado (de 2 a 4 colores) de una variante de color. Cada color se elige con el selector, se escribe
// su código ("#F54927") o su nombre ("Morado"); el que no tiene nombre en la tabla toma el más parecido. Las celdas de
// la tela base, el hilo y la paleta salen del degradado (`completarVariantes` en src/ficha/paleta.ts).
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import { hexCompleto, hexDeNombre, luminancia, nombreDeHex } from '../ficha/colorCss.ts'
import { claveCelda, hexDe, type ColorDegradado } from '../ficha/paleta.ts'
import { avisar } from '../lib/avisos.ts'

type Cambiar = (fn: (d: FichaDoc) => void, campo?: string) => void

const NEGRO: ColorDegradado = { nombre: 'Negro', hex: '#121212' }
const BLANCO: ColorDegradado = { nombre: 'Blanco', hex: '#FFFFFF' }
/** El color que sigue: blanco después de uno oscuro y negro después de uno claro. */
const contrario = (c: ColorDegradado) => (luminancia(c.hex) < 0.2 ? BLANCO : NEGRO)

/** Las celdas de la tela base vuelven a salir del degradado (las escritas antes ya no valen). */
function deRegla(d: FichaDoc, v: number) {
  d.procedencia = { ...d.procedencia, [claveCelda(v, 'base', 'color')]: 'regla', [claveCelda(v, 'base', 'codigo')]: 'regla' }
}

function Fila({ c, i, n, poner, quitar }: { c: ColorDegradado; i: number; n: number; poner: (c: ColorDegradado) => void; quitar?: () => void }) {
  const { t } = useTranslation()
  // El código se escribe de a una cifra: solo pasa al degradado cuando está completo.
  const [texto, setTexto] = useState(c.hex)
  const [previo, setPrevio] = useState(c.hex)
  if (c.hex !== previo) {
    setPrevio(c.hex)
    setTexto(c.hex)
  }
  // El nombre que se puso solo sigue al color; uno escrito por la usuaria (aquí o antes de abrir la ficha) se queda.
  const [escrito, setEscrito] = useState(false)
  const solo = !c.nombre.trim() || (!escrito && c.nombre === nombreDeHex(c.hex))
  const conHex = (hex: string) => poner({ hex, nombre: solo ? nombreDeHex(hex) : c.nombre })
  return (
    <li className="degradado-color">
      <input type="color" aria-label={t('editor.degradado.selector', { n: i + 1 })} value={c.hex.toLowerCase()} onChange={(e) => conHex(e.target.value.toUpperCase())} />
      <input
        className="medida"
        aria-label={t('editor.degradado.codigo', { n: i + 1 })}
        value={texto}
        maxLength={7}
        spellCheck={false}
        onChange={(e) => {
          setTexto(e.target.value)
          const hex = hexCompleto(e.target.value)
          if (hex) conHex(hex)
        }}
      />
      <input
        aria-label={t('editor.degradado.nombre', { n: i + 1 })}
        value={c.nombre}
        maxLength={40}
        onChange={(e) => {
          setEscrito(true)
          // Un nombre de la tabla trae su color, salvo que el color sea uno propio (#43050A sigue siendo #43050A).
          const deTabla = hexDeNombre(nombreDeHex(c.hex)) === c.hex.toUpperCase()
          poner({ nombre: e.target.value, hex: (deTabla && hexDeNombre(e.target.value)) || c.hex })
        }}
      />
      {quitar && n > 2 && (
        <button type="button" className="btn-icono" data-variante="quitar" aria-label={t('editor.degradado.quitarColor', { n: i + 1 })} onClick={quitar}>
          ×
        </button>
      )}
    </li>
  )
}

export function Degradado({ v, variante, cambiar }: { v: number; variante: FichaDoc['variantes'][number]; cambiar: Cambiar }) {
  const { t } = useTranslation()
  const colores = variante.degradado
  const editar = (fn: (lista: ColorDegradado[]) => ColorDegradado[]) =>
    cambiar((d) => {
      const x = d.variantes[v]
      if (!x?.degradado) return
      x.degradado = fn(x.degradado)
      deRegla(d, v)
    }, 'variantes')

  if (!colores) {
    const agregar = () =>
      cambiar((d) => {
        const x = d.variantes[v]
        if (!x) return
        const hex = hexDe(x.base)
        const primero = hex ? { nombre: x.base.color.trim() || nombreDeHex(hex), hex } : BLANCO
        x.degradado = [primero, contrario(primero)]
        deRegla(d, v)
      }, 'variantes')
    return (
      <button type="button" className="btn-texto" onClick={agregar}>
        {t('editor.degradado.agregar')}
      </button>
    )
  }

  const quitarDegradado = () =>
    cambiar((d) => {
      const x = d.variantes[v]
      const primero = x?.degradado?.[0]
      if (!x || !primero) return
      delete x.degradado
      // La tela base queda del primer color; su código, el de la tabla si coincide o el que tenía.
      x.base.color = primero.nombre
      x.base.codigo = primero.hex
      d.procedencia = {
        ...d.procedencia,
        [claveCelda(v, 'base', 'color')]: 'usuaria',
        [claveCelda(v, 'base', 'codigo')]: hexDeNombre(primero.nombre) === primero.hex ? 'regla' : 'usuaria',
      }
    }, 'variantes')
  const quitarConAviso = () => {
    quitarDegradado()
    avisar(t('editor.degradado.quitado'), () =>
      cambiar((d) => {
        const x = d.variantes[v]
        if (!x) return
        x.degradado = colores
        deRegla(d, v)
      }, 'variantes'),
    )
  }

  return (
    <fieldset className="degradado">
      <legend>{t('editor.degradado.titulo')}</legend>
      <div className="degradado-franja" style={{ background: `linear-gradient(to right, ${colores.map((c) => c.hex).join(', ')})` }} aria-hidden="true" />
      <ol>
        {colores.map((c, i) => (
          <Fila
            key={i}
            c={c}
            i={i}
            n={colores.length}
            poner={(nuevo) => editar((l) => l.map((x, j) => (j === i ? nuevo : x)))}
            quitar={() => {
              editar((l) => l.filter((_, j) => j !== i))
              avisar(t('editor.degradado.colorQuitado', { nombre: c.nombre || c.hex }), () => editar((l) => [...l.slice(0, i), c, ...l.slice(i)]))
            }}
          />
        ))}
      </ol>
      <p className="nota">{t('editor.degradado.ayuda')}</p>
      <div className="degradado-acciones">
        {colores.length < 4 && (
          <button type="button" className="btn-texto" onClick={() => editar((l) => [...l, contrario(l[l.length - 1] ?? BLANCO)])}>
            {t('editor.degradado.otroColor')}
          </button>
        )}
        <button type="button" className="btn-texto" data-variante="peligro" onClick={quitarConAviso}>
          {t('editor.degradado.quitar')}
        </button>
      </div>
    </fieldset>
  )
}
