// Forma del paso a paso (src/catalog/pasos/<diseño>.json), que genera scripts/pasos.ts.
export interface Seccion {
  titulo: string
  nivel: number
  /** Es un paso numerado ("Paso 3: …" o "Step 3: …"): se puede marcar como hecho. */
  paso: boolean
  /** HTML generado por scripts/pasos.ts: todo el texto va escapado y solo usa etiquetas de una lista corta. */
  html: string
}

export interface Pasos {
  slug: string
  titulo: string
  /** 'es': traducción del repo; 'en': la guía original, para los diseños aún sin traducir. */
  idioma: 'es' | 'en'
  /** Escrito para ConfeccIA (diseño propio), no traducido de FreeSewing. */
  propio: boolean
  fuente: string
  revisado: boolean
  /** Comentarios <!-- revisar: … --> de la traducción, para la modista. */
  dudas: string[]
  intro: string
  secciones: Seccion[]
}
