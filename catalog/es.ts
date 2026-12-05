// Enriquecimiento en español (es-CO) de los diseños de FreeSewing: nombre, tipo de prenda, público, tela y sinónimos.
// Escrito a mano a partir de about.json de cada paquete. Lo que no está aquí no entra al catálogo (p. ej. `library`).

export const TIPOS = [
  'vestido-de-bano',
  'ropa-interior',
  'camiseta-top',
  'camisa',
  'buzo',
  'chaqueta-abrigo',
  'chaleco',
  'pantalon',
  'short',
  'leggings',
  'falda',
  'vestido',
  'enterizo',
  'bloque-base',
  'bebe',
  'accesorio',
  'historico-disfraz',
  'juguete',
] as const
export type Tipo = (typeof TIPOS)[number]

export const PUBLICOS = ['mujer', 'hombre', 'unisex', 'bebe'] as const
export type Publico = (typeof PUBLICOS)[number]

/** punto = tejido de punto o elástico; plana = tejido plano. */
export type Tela = 'punto' | 'plana'

export interface Enriquecimiento {
  nombre: string
  tipo: Tipo
  publico: Publico
  tela: Tela
  descripcion: string
  sinonimos: string[]
  /** Opciones de FreeSewing que definen este preset (porcentajes como fracción: 0,2 = 20 %). */
  ajustes?: Record<string, number | boolean | string>
}

const e = (
  nombre: string,
  tipo: Tipo,
  publico: Publico,
  tela: Tela,
  descripcion: string,
  sinonimos: string[] = [],
  ajustes?: Enriquecimiento['ajustes'],
): Enriquecimiento => ({ nombre, tipo, publico, tela, descripcion, sinonimos, ...(ajustes && { ajustes }) })

export const DISENOS: Record<string, Enriquecimiento> = {
  aaron: e('Camiseta esqueleto Aaron', 'camiseta-top', 'unisex', 'punto', 'Camiseta sin mangas tipo esqueleto, con ribete en cuello y sisas.', ['esqueleto', 'camisilla', 'tank top', 'sin mangas']),
  albert: e('Delantal Albert', 'accesorio', 'unisex', 'plana', 'Delantal de cocina o de taller con peto.', ['delantal', 'mandil']),
  ashley: e('Short de línea A Ashley', 'short', 'mujer', 'plana', 'Short amplio de línea A, con pretina.', ['pantaloneta', 'bermuda']),
  bee: e('Top de bikini Bee', 'vestido-de-bano', 'mujer', 'punto', 'Top de bikini con copas triangulares y tiras para amarrar.', ['bikini', 'brasier de baño', 'top de baño', 'traje de baño', 'ropa de baño']),
  bella: e('Bloque base de corpiño Bella', 'bloque-base', 'mujer', 'plana', 'Molde base de corpiño de dama con pinzas, para desarrollar otros diseños.', ['patrón base', 'molde base', 'corpiño']),
  benjamin: e('Corbatín Benjamin', 'accesorio', 'hombre', 'plana', 'Corbatín o moño para traje.', ['moño', 'pajarita']),
  bent: e('Bloque base de cuerpo Bent', 'bloque-base', 'hombre', 'plana', 'Molde base de cuerpo de caballero con manga en dos piezas.', ['patrón base', 'molde base']),
  bibi: e('Bloque base de top de punto Bibi', 'bloque-base', 'mujer', 'punto', 'Molde base de top para tejido de punto.', ['patrón base', 'molde base']),
  bob: e('Babero Bob', 'bebe', 'bebe', 'plana', 'Babero para bebé.', ['babero', 'baberito']),
  breanna: e('Bloque base de cuerpo Breanna', 'bloque-base', 'mujer', 'plana', 'Molde base de cuerpo de dama.', ['patrón base', 'molde base']),
  brian: e('Bloque base de cuerpo Brian', 'bloque-base', 'hombre', 'plana', 'Molde base de cuerpo de caballero.', ['patrón base', 'molde base']),
  bruce: e('Bóxer Bruce', 'ropa-interior', 'hombre', 'punto', 'Bóxer ajustado de caballero.', ['bóxer', 'calzoncillo', 'interior']),
  carlita: e('Abrigo largo Carlita', 'chaqueta-abrigo', 'mujer', 'plana', 'Abrigo largo cruzado con capa, versión dama.', ['gabán', 'sobretodo']),
  carlton: e('Abrigo largo Carlton', 'chaqueta-abrigo', 'hombre', 'plana', 'Abrigo largo cruzado con capa, versión caballero.', ['gabán', 'sobretodo']),
  cathrin: e('Corsé Cathrin', 'ropa-interior', 'mujer', 'plana', 'Corsé bajo busto o faja moldeadora con varillas.', ['faja', 'corset', 'cinturilla']),
  charlie: e('Pantalón chino Charlie', 'pantalon', 'unisex', 'plana', 'Pantalón chino con bolsillos sesgados y bolsillos de ribete atrás.', ['chino', 'pantalón casual', 'dril']),
  cornelius: e('Pantalón de ciclismo Cornelius', 'pantalon', 'unisex', 'plana', 'Pantalón a la rodilla para ciclismo.', ['bombacho', 'pescador']),
  crux: e('Pantalón de escalada Crux', 'pantalon', 'unisex', 'plana', 'Pantalón para escalada o caminata, con movilidad en la rodilla.', ['pantalón de montaña', 'outdoor']),
  devon: e('Chaqueta de jean Devon', 'chaqueta-abrigo', 'hombre', 'plana', 'Chaqueta de jean clásica con canesú y bolsillos de parche.', ['chaqueta de jean', 'chaqueta denim', 'chompa']),
  diana: e('Blusa de cuello drapeado Diana', 'camiseta-top', 'mujer', 'punto', 'Blusa con escote drapeado (cuello caído).', ['blusa', 'drapeado']),
  florence: e('Tapabocas Florence', 'accesorio', 'unisex', 'plana', 'Tapabocas de tela con costura central.', ['tapabocas', 'mascarilla']),
  florent: e('Boina plana Florent', 'accesorio', 'unisex', 'plana', 'Gorra plana tipo boina.', ['boina', 'gorra', 'sombrero']),
  gozer: e('Disfraz de fantasma Gozer', 'historico-disfraz', 'unisex', 'plana', 'Disfraz de fantasma.', ['disfraz', 'halloween']),
  hannah: e('Buzo con capota Hannah', 'buzo', 'mujer', 'punto', 'Buzo con capota y bolsillo canguro.', ['hoodie', 'saco', 'sudadera', 'capota']),
  hi: e('Tiburón de peluche Hi', 'juguete', 'unisex', 'plana', 'Peluche de tiburón.', ['peluche', 'muñeco']),
  holmes: e('Gorro de cazador Holmes', 'accesorio', 'unisex', 'plana', 'Gorro con visera y orejeras.', ['gorro', 'sombrero']),
  hortensia: e('Bolso Hortensia', 'accesorio', 'mujer', 'plana', 'Bolso de mano con cremallera y forro.', ['bolso', 'cartera']),
  huey: e('Buzo con cremallera Huey', 'buzo', 'unisex', 'punto', 'Buzo abierto con cremallera y capota, manga ranglan.', ['hoodie', 'chaqueta deportiva', 'saco', 'sudadera']),
  hugo: e('Buzo con capota Hugo', 'buzo', 'unisex', 'punto', 'Buzo cerrado con capota y manga ranglan.', ['hoodie', 'saco', 'sudadera', 'capota']),
  jaeger: e('Saco sport Jaeger', 'chaqueta-abrigo', 'hombre', 'plana', 'Saco de vestir tipo blazer, con forro.', ['blazer', 'saco de vestir', 'americana']),
  jane: e('Camisón histórico Jane', 'historico-disfraz', 'mujer', 'plana', 'Camisón interior de estilo de 1790.', ['camisón', 'histórico']),
  jett: e('Chaqueta bomber Jett', 'chaqueta-abrigo', 'unisex', 'plana', 'Chaqueta bomber o universitaria con resortes en puños y ruedo.', ['bomber', 'chaqueta universitaria', 'chompa']),
  lily: e('Leggings Lily', 'leggings', 'mujer', 'punto', 'Leggings básicos.', ['licra', 'lycra', 'malla', 'calzas']),
  lucy: e('Bolsillo histórico Lucy', 'historico-disfraz', 'mujer', 'plana', 'Bolsillo para amarrar a la cintura, de estilo histórico.', ['bolsillo', 'histórico']),
  lumina: e('Leggings deportivos Lumina', 'leggings', 'unisex', 'punto', 'Leggings deportivos con piezas que siguen la pierna.', ['licra', 'lycra', 'malla', 'deportivo']),
  lumira: e('Leggings Lumira', 'leggings', 'unisex', 'punto', 'Leggings con opciones de pretina y bolsillos.', ['licra', 'lycra', 'malla', 'deportivo']),
  lunetius: e('Capa romana Lunetius', 'historico-disfraz', 'unisex', 'plana', 'Capa histórica romana (lacerna).', ['capa', 'disfraz', 'histórico']),
  noble: e('Bloque base con cortes princesa Noble', 'bloque-base', 'mujer', 'plana', 'Molde base de corpiño con cortes princesa.', ['patrón base', 'molde base', 'corte princesa']),
  octoplushy: e('Pulpo de peluche Octoplushy', 'juguete', 'unisex', 'plana', 'Peluche de pulpo.', ['peluche', 'muñeco']),
  onyx: e('Enterizo de baño Onyx', 'vestido-de-bano', 'unisex', 'punto', 'Enterizo de baño de una pieza tipo surf, con manga ranglan corta, pierna corta y cremallera. Con mangas y piernas largas sirve de body o pijama.', ['enterizo de baño', 'traje de surf', 'body', 'pijama', 'mameluco', 'traje de baño'], { sleeveLength: 0.05, legLength: 0.05 }),
  opal: e('Overol Opal', 'enterizo', 'unisex', 'plana', 'Overol con peto y tirantes.', ['overol', 'jardinera', 'peto']),
  otis: e('Mameluco de bebé Otis', 'bebe', 'bebe', 'punto', 'Mameluco o pelele para bebé.', ['mameluco', 'body de bebé', 'pelele']),
  paco: e('Pantalón de verano Paco', 'pantalon', 'unisex', 'plana', 'Pantalón suelto de verano con pretina de resorte.', ['pantalón fresco', 'pantalón de lino']),
  penelope: e('Falda lápiz Penelope', 'falda', 'mujer', 'plana', 'Falda lápiz ajustada con pinzas y cremallera.', ['falda tubo', 'falda recta']),
  percy: e('Short bombacho Percy', 'short', 'unisex', 'plana', 'Short amplio con aletilla frontal.', ['bombacho', 'pantaloneta']),
  polly: e('Muñeca de trapo Polly', 'juguete', 'unisex', 'plana', 'Muñeca de tela.', ['muñeca', 'peluche']),
  sabrina: e('Top deportivo Sabrina', 'ropa-interior', 'mujer', 'punto', 'Top o brasier deportivo.', ['top deportivo', 'brasier deportivo', 'bralette']),
  sandy: e('Falda circular Sandy', 'falda', 'mujer', 'plana', 'Falda circular o semicircular.', ['falda de vuelo', 'falda campana']),
  sarah: e('Bloque base de falda Sarah', 'bloque-base', 'mujer', 'plana', 'Molde base de falda (sistema Aldrich).', ['patrón base', 'molde base']),
  sasha: e('Vestido skater Sasha', 'vestido', 'mujer', 'punto', 'Vestido de falda con vuelo, cortes princesa y bolsillos.', ['vestido de vuelo', 'vestido casual']),
  shale: e('Short Shale', 'short', 'unisex', 'punto', 'Short básico para pijama, deporte o interior.', ['pantaloneta', 'short de pijama']),
  shelly: e('Camiseta de baño Shelly', 'vestido-de-bano', 'unisex', 'punto', 'Camiseta de manga ranglan para baño (protección solar).', ['camiseta de baño', 'licra de surf', 'rash guard', 'traje de baño']),
  shin: e('Pantaloneta de baño Shin', 'vestido-de-bano', 'hombre', 'plana', 'Pantaloneta de baño con resorte en la cintura.', ['pantaloneta de baño', 'short de baño', 'traje de baño']),
  simon: e('Camisa Simon', 'camisa', 'hombre', 'plana', 'Camisa de botones con cuello, canesú y puños.', ['camisa de vestir', 'camisa formal']),
  simone: e('Camisa Simone', 'camisa', 'mujer', 'plana', 'Camisa de botones con ajuste para busto.', ['camisa de dama', 'blusa camisera']),
  skully: e('Calavera de peluche Skully', 'juguete', 'unisex', 'plana', 'Peluche de la mascota de FreeSewing.', ['peluche']),
  sophie: e('Vestido lencero Sophie', 'vestido', 'mujer', 'plana', 'Vestido de tirantes con busto fruncido.', ['vestido de tiras', 'slip dress', 'vestido lencero']),
  sunny: e('Falda de aberturas laterales Sunny', 'falda', 'mujer', 'plana', 'Falda con aberturas a los lados, de estilo del siglo XVIII.', ['falda histórica']),
  sven: e('Saco Sven', 'buzo', 'unisex', 'punto', 'Saco o buzo cuello redondo, sencillo.', ['saco', 'sudadera', 'suéter', 'buzo cuello redondo']),
  tamiko: e('Blusa cero desperdicio Tamiko', 'camiseta-top', 'unisex', 'plana', 'Blusa holgada cortada sin desperdicio de tela.', ['blusa', 'cero desperdicio']),
  teagan: e('Camiseta Teagan', 'camiseta-top', 'unisex', 'punto', 'Camiseta básica de manga corta o larga.', ['camiseta', 'camibuso', 't-shirt', 'polo']),
  tiberius: e('Túnica romana Tiberius', 'historico-disfraz', 'unisex', 'plana', 'Túnica histórica romana.', ['túnica', 'disfraz']),
  tina: e('Blusa cruzada Tina', 'camiseta-top', 'mujer', 'punto', 'Blusa de falso cruce adelante.', ['blusa cruzada', 'wrap top']),
  titan: e('Bloque base de pantalón Titan', 'bloque-base', 'unisex', 'plana', 'Molde base de pantalón.', ['patrón base', 'molde base']),
  toni: e('Top ajustado Toni', 'camiseta-top', 'mujer', 'punto', 'Top ajustado con opciones de escote.', ['top', 'blusa ajustada']),
  trayvon: e('Corbata Trayvon', 'accesorio', 'hombre', 'plana', 'Corbata clásica.', ['corbata']),
  tristan: e('Top con cortes princesa Tristan', 'camiseta-top', 'mujer', 'plana', 'Top ajustado con cortes princesa.', ['blusa', 'corte princesa', 'corsé top']),
  uma: e('Panty Uma', 'ropa-interior', 'mujer', 'punto', 'Panty básico muy personalizable.', ['panty', 'calzón', 'interior', 'tanga', 'cachetero']),
  umbra: e('Panty Umbra', 'ropa-interior', 'mujer', 'punto', 'Panty básico con más opciones de tiro y laterales.', ['panty', 'calzón', 'interior', 'cachetero']),
  wahid: e('Chaleco Wahid', 'chaleco', 'hombre', 'plana', 'Chaleco clásico de vestir, entallado.', ['chaleco de vestir']),
  walburga: e('Tabardo medieval Walburga', 'historico-disfraz', 'unisex', 'plana', 'Tabardo o sobreveste de estilo medieval.', ['disfraz', 'medieval']),
  waralee: e('Pantalón cruzado Waralee', 'pantalon', 'unisex', 'plana', 'Pantalón de envolver (tipo tailandés) que se amarra.', ['pantalón tailandés', 'pantalón de yoga']),
  yuri: e('Saco Yuri', 'buzo', 'unisex', 'punto', 'Saco de cuello alto cruzado, sin cremallera.', ['saco', 'suéter', 'sudadera']),
}

/** Nombres en español de las medidas de FreeSewing (para mostrar qué medidas pide cada preset). */
export const MEDIDAS: Record<string, string> = {
  ankle: 'Contorno de tobillo',
  biceps: 'Contorno de bíceps',
  bustFront: 'Busto delantero',
  bustPointToUnderbust: 'Punto de busto a bajo busto',
  bustSpan: 'Separación de busto',
  chest: 'Contorno de pecho',
  crossSeam: 'Tiro completo',
  crossSeamFront: 'Tiro delantero',
  crotchDepth: 'Altura de tiro',
  head: 'Contorno de cabeza',
  heel: 'Contorno de talón',
  highBust: 'Contorno de alto busto',
  highBustFront: 'Alto busto delantero',
  hips: 'Contorno de cadera',
  hpsToBust: 'Hombro (cuello) a busto',
  hpsToWaistBack: 'Talle espalda',
  hpsToWaistFront: 'Talle delantero',
  inseam: 'Entrepierna',
  knee: 'Contorno de rodilla',
  neck: 'Contorno de cuello',
  seat: 'Contorno de glúteo',
  seatBack: 'Glúteo espalda',
  shoulderSlope: 'Caída de hombro',
  shoulderToElbow: 'Hombro a codo',
  shoulderToShoulder: 'Ancho de hombros',
  shoulderToWrist: 'Largo de brazo',
  underbust: 'Contorno de bajo busto',
  upperLeg: 'Contorno de muslo',
  waist: 'Contorno de cintura',
  waistBack: 'Cintura espalda',
  waistToArmpit: 'Cintura a axila',
  waistToFloor: 'Cintura al piso',
  waistToHips: 'Cintura a cadera',
  waistToKnee: 'Cintura a rodilla',
  waistToSeat: 'Cintura a glúteo',
  waistToUnderbust: 'Cintura a bajo busto',
  waistToUpperLeg: 'Cintura a muslo',
  wrist: 'Contorno de muñeca',
}
