// Metadatos del paquete: la plantilla puede traer nombres y rutas de quien la editó antes.
// Se reemplazan por el autor del export (la marca de la usuaria) y se quita la ruta local.
import { NS, Pkg, children, descendants, root, type XEl } from './pkg.ts'

const VT = 'http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes'
const MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006'

function setText(el: XEl, text: string): void {
  el.textContent = text
}

export async function sanitizeMetadata(pkg: Pkg, author: string, now = new Date()): Promise<void> {
  // docProps/core.xml: creador, último modificador y fecha de modificación.
  if (pkg.has('docProps/core.xml')) {
    const core = await pkg.xml('docProps/core.xml')
    for (const name of ['creator', 'lastModifiedBy']) for (const el of descendants(core, name)) setText(el, author)
    for (const el of descendants(core, 'modified')) setText(el, now.toISOString().replace(/\.\d+Z$/, 'Z'))
    pkg.touch('docProps/core.xml')
  }

  // docProps/app.xml: empresa y responsable vacíos.
  if (pkg.has('docProps/app.xml')) {
    const app = await pkg.xml('docProps/app.xml')
    for (const name of ['Company', 'Manager']) for (const el of descendants(app, name)) setText(el, '')
    pkg.touch('docProps/app.xml')
  }

  // Autores de comentarios (comments*.xml) y personas de comentarios encadenados.
  for (const p of pkg.paths().filter((x) => /^xl\/comments\d*\.xml$/.test(x))) {
    const doc = await pkg.xml(p)
    for (const el of descendants(doc, 'author')) setText(el, author)
    pkg.touch(p)
  }
  for (const p of pkg.paths().filter((x) => /^xl\/persons\/.+\.xml$/.test(x))) {
    const doc = await pkg.xml(p)
    for (const el of descendants(doc, 'person')) {
      el.setAttribute('displayName', author)
      el.removeAttribute('userId')
    }
    pkg.touch(p)
  }

  // workbook.xml: x15ac:absPath guarda la carpeta local donde se guardó el archivo.
  const wb = await pkg.xml('xl/workbook.xml')
  for (const el of descendants(wb, 'absPath')) {
    const alt = el.parentNode?.parentNode as XEl | null
    const target = alt && alt.namespaceURI === MC && alt.localName === 'AlternateContent' ? alt : el
    target.parentNode?.removeChild(target)
    pkg.touch('xl/workbook.xml')
  }
}

/** docProps/app.xml: HeadingPairs y TitlesOfParts con las hojas reales del libro. */
export async function syncAppSheets(pkg: Pkg): Promise<void> {
  if (!pkg.has('docProps/app.xml')) return
  const app = await pkg.xml('docProps/app.xml')
  const wb = await pkg.xml('xl/workbook.xml')
  const names = descendants(wb, 'sheet')
    .filter((s) => s.namespaceURI === NS.main)
    .map((s) => s.getAttribute('name') ?? '')
  const doc = app
  const props = root(doc)
  const vector = (parent: string) => {
    let p = children(props).find((c) => c.localName === parent)
    if (!p) {
      p = doc.createElementNS(props.namespaceURI, parent)
      props.appendChild(p)
    }
    while (p.firstChild) p.removeChild(p.firstChild)
    const v = doc.createElementNS(VT, 'vt:vector')
    p.appendChild(v)
    return v
  }
  // app.xml es informativo: se reescribe solo con la categoría de hojas (otras, como rangos con nombre, se omiten).
  const hp = vector('HeadingPairs')
  hp.setAttribute('size', '2')
  hp.setAttribute('baseType', 'variant')
  const label = doc.createElementNS(VT, 'vt:variant')
  const lp = doc.createElementNS(VT, 'vt:lpstr')
  lp.appendChild(doc.createTextNode('Worksheets'))
  label.appendChild(lp)
  const count = doc.createElementNS(VT, 'vt:variant')
  const i4 = doc.createElementNS(VT, 'vt:i4')
  i4.appendChild(doc.createTextNode(String(names.length)))
  count.appendChild(i4)
  hp.appendChild(label)
  hp.appendChild(count)

  const tp = vector('TitlesOfParts')
  tp.setAttribute('size', String(names.length))
  tp.setAttribute('baseType', 'lpstr')
  for (const n of names) {
    const s = doc.createElementNS(VT, 'vt:lpstr')
    s.appendChild(doc.createTextNode(n))
    tp.appendChild(s)
  }
  pkg.touch('docProps/app.xml')
}
