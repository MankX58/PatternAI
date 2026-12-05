// Avisos de compatibilidad que la UI muestra junto al botón de descarga del xlsx.
// Google Sheets no importa cuadros de texto ni formas: las especificaciones del plano se perderían.
// La alternativa que ofrece la UI es descargar el PDF (fiel en cualquier visor).
import type { Fill, Mapping } from './index.ts'

export type ExportNotice = 'export.notice.sheetsTextbox'

export function exportNotices(mapping: Mapping, fill: Fill): ExportNotice[] {
  const usesTextbox = mapping.textboxes.some((t) => (fill.textboxes?.[t.field]?.length ?? 0) > 0)
  return usesTextbox ? ['export.notice.sheetsTextbox'] : []
}
