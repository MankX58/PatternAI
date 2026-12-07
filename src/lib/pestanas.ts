// Teclado de una lista de pestañas (patrón de ARIA, UI_AUDIT G-10): ← → Inicio y Fin mueven el foco y eligen la
// pestaña (activación automática). Con `tabIndex` 0 solo en la elegida, un Tab entra al grupo y el siguiente sale.
import type { KeyboardEvent } from 'react'

export function teclasPestanas(e: KeyboardEvent<HTMLElement>) {
  const tabs = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')]
  const i = tabs.indexOf(e.target as HTMLElement)
  const n = ({ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 } as Record<string, number>)[e.key]
  if (i < 0 || n === undefined) return
  e.preventDefault()
  const t = tabs[(n + tabs.length) % tabs.length]
  t?.focus()
  t?.click()
}
