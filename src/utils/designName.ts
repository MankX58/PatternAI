type DesignCtor = new () => { designConfig?: { data?: { name?: string } } }

const cache = new Map<string, string>()

/** Nombre legible del diseño FreeSewing; instancia cada diseño una sola vez. */
export function designName(name: string, Design: DesignCtor): string {
  let full = cache.get(name)
  if (full === undefined) {
    try {
      full = new Design().designConfig?.data?.name ?? name
    } catch {
      full = name
    }
    cache.set(name, full)
  }
  return full
}
