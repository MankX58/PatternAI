import type { ReactNode } from 'react'

/** Volver a la página anterior: una cinta con flecha que se adelanta al pasar el puntero (como "Volver al catálogo"). */
export default function Volver({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="volver-catalogo volver" href={href}>
      <svg className="volver-flecha" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19 12H5m6-7-7 7 7 7" />
      </svg>
      {children}
    </a>
  )
}
