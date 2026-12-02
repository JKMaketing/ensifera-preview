/* =========================================================================
   ENSIFERA · Base de conocimiento de marca para la tienda, el bot y el CRM.
   Fuentes: fichas reales de ensifera.co (Shopify), manual de marca, plan de
   90 días, instrucción GPT de la agencia, reportes de pauta y reseñas Google.
   Todo lo marcado con  confirm:true  es una PROPUESTA que Ensifera debe validar.
   ========================================================================= */
window.BRAND = {
  name: "Ensifera Editores",
  short: "Ensifera",
  whatsapp: "573000000000",              // confirm:true — número de la línea principal
  whatsappLabel: "+57 300 000 0000",       // confirm:true
  store: {
    city: "Cali",
    label: "Cali: Cra 5 # 3-76, San Antonio · Bogotá: CC Hacienda Santa Bárbara, local A137",   // real (respuestas de los asesores en MBS)
    mapsQuery: "Ensifera Nature Cali",
    list: ["Cali · Cra 5 # 3-76, barrio San Antonio", "Bogotá · CC Hacienda Santa Bárbara, local A137"],
  },
  hours: "Lun a Vie 8:00–18:00 · Sáb 8:00–12:30",   // real (mensaje automático de MBS)
  google: { rating: 4.9, count: 18, place: "Ensifera Nature" },
  claims: [
    { n: 35000, suffix: "+", label: "ejemplares vendidos de la Guía de campo" },
    { n: 2100, suffix: "", label: "especies de aves ilustradas" },
    { n: 5000, suffix: "+", label: "ilustraciones de Miles McMullan" },
    { n: 4.9, suffix: "★", label: "calificación en Google", decimals: 1 },
  ],
};

/* Políticas comerciales. Lo real viene de las fichas; lo demás es propuesta. */
window.POLICY = {
  freeShippingNote: "Envío incluido a las principales ciudades del país", // real (fichas de producto)
  mainCities: ["Bogotá, D.C.", "Medellín", "Cali", "Barranquilla", "Cartagena", "Bucaramanga", "Pereira", "Manizales", "Armenia", "Santa Marta", "Cúcuta", "Ibagué", "Villavicencio", "Pasto", "Palmira", "Neiva", "Popayán", "Montería", "Tunja", "Valledupar", "Sincelejo", "Envigado", "Itagüí", "Bello", "Soacha", "Chía", "Floridablanca", "Rionegro", "Jamundí", "Yumbo", "Dosquebradas"],
  otherCityFee: 14900,       // confirm:true — recargo municipios no principales
  etaMain: "1 a 3 días hábiles",   // confirm:true
  etaOther: "3 a 6 días hábiles",  // confirm:true
  comboDiscount: 0.10,       // confirm:true — 10% en el segundo producto del combo
  giftWrap: 0,               // confirm:true — empaque de regalo sin costo
  pickup: [
    { id: "cali", label: "Recoger en tienda · Cali (Cra 5 # 3-76, San Antonio)", eta: "Listo en 2 horas" },
    { id: "bogota", label: "Recoger en tienda · Bogotá (CC Hacienda Santa Bárbara, local A137)", eta: "Listo en 2 horas" },
  ],
  pay: [
    { id: "wompi", label: "Tarjeta crédito / débito", sub: "Visa · Mastercard · Amex · Diners", icon: "card" },
    { id: "pse", label: "PSE", sub: "Débito desde tu banco", icon: "bank" },
    { id: "nequi", label: "Nequi / Bancolombia", sub: "Paga desde tu app", icon: "phone" },
    { id: "transfer", label: "Transferencia Bancolombia o Llave (Bre-B)", sub: "Lo que hoy usan los asesores · confirmación automática", icon: "bank" },
    { id: "addi", label: "Paga a cuotas con Addi", sub: "Hasta 3 cuotas sin interés*", icon: "split", confirm: true },
    { id: "cod", label: "Pago contra entrega", sub: "Efectivo al recibir · ciudades principales", icon: "cash", confirm: true },
  ],
};

/* Fichas enriquecidas de los productos que más conversan (reportes de pauta jul-2026). */
window.KB = {
  "guia-de-campo-aves-de-colombia": {
    alias: ["guia de campo", "guia aves de colombia", "mcmullan", "guia de aves", "biblia de los pajaros", "guia de las aves de colombia", "guias de aves", "libro de las aves de colombia", "aves de colombia"],
    persona: ["campo", "ciencia", "regalo"],
    hook: "La guía que no puede faltar en tu salida de pajareo.",
    bullets: ["+35.000 ejemplares vendidos", "≈2.100 especies · 528 páginas", "+5.000 ilustraciones y ~2.000 mapas", "Taxonomía eBird/Clements (oct. 2022)", "Nombres en español, inglés y científico", "QR con recursos digitales"],
    award: "Entre las 25 mejores guías de aves del mundo (Neotropical Bird Club, 1994–2020)",
    combo: ["accesorios-libreta-notas-pajarear-campo", "binoculares-megrezo-10-42", "guia-ilustrada-de-los-mamiferos-de-colombia"],
  },
  "guia-field-guide-to-the-birds-of-colombia": {
    alias: ["field guide", "english", "ingles", "in english", "birds of colombia"],
    persona: ["campo", "regalo"],
    hook: "La misma guía de referencia, escrita en inglés (4.ª edición).",
    bullets: ["≈2.100 especies · 523 páginas", "+5.000 ilustraciones · ~2.000 mapas", "Texto en inglés, nombres en 3 idiomas", "Ideal para visitantes y guías bilingües"],
    combo: ["accesorios-libreta-notas-pajarear-campo", "libros-aves-silvestres-de-colombia", "binoculares-vortex-optics-triumph-hd-10-42"],
  },
  "libros-las-aves-mas-hermosas-de-colombia": {
    alias: ["aves mas hermosas", "las mas hermosas", "libro de lujo", "libro grande", "coffee table", "libro de mesa", "andigraf"],
    persona: ["regalo", "decorar"],
    hook: "La pieza más hermosa de tu biblioteca ya existe.",
    bullets: ["Cerca de 1.000 fotografías profesionales", "368 páginas · pasta dura de lujo", "Gran formato 29 × 22,5 cm", "Textos en español e inglés", "QR con cantos de las aves"],
    award: "Premio Andigraf N.º 1 (creativo de marca)",
    combo: ["libros-mariposas-andinas-de-colombia", "libros-alas-de-colombia-arte-color-vuelo", "libros-arte-de-pajaros-pablo-neruda"],
  },
  "libros-mariposas-andinas-de-colombia": {
    alias: ["mariposas", "mariposa", "insectos"],
    persona: ["regalo", "decorar"],
    hook: "Colombia es el país N.º 1 en diversidad de mariposas del mundo.",
    bullets: ["+300 fotografías en alta calidad", "292 páginas · pasta dura de lujo", "Gran formato 29 × 22,5 cm", "Envío gratuito a ciudades principales"],
    combo: ["libros-las-aves-mas-hermosas-de-colombia", "libros-alas-de-colombia-arte-color-vuelo", "cartilla-colorear-mamiferos-colombia"],
  },
  "guia-ilustrada-de-los-mamiferos-de-colombia": {
    alias: ["mamiferos", "mamifero", "jaguar", "murcielagos", "primates", "guia de mamiferos"],
    persona: ["ciencia", "campo", "regalo"],
    hook: "Colombia es mucho más que aves: 553 especies de mamíferos en una sola guía.",
    bullets: ["553 especies registradas (a 2025)", "13 órdenes · 51 familias · 221 géneros", "Mapas de distribución + QR", "Estado de conservación (IUCN, MinAmbiente, CITES)", "64 especies endémicas"],
    combo: ["guia-de-campo-aves-de-colombia", "cartilla-colorear-mamiferos-colombia", "camara-trampa-bushnell-core-s4k"],
  },
  "libros-aves-silvestres-de-colombia": {
    alias: ["aves silvestres", "silvestres", "gaviria"],
    persona: ["regalo", "decorar"],
    hook: "30 años de fotografía de campo en 400 imágenes.",
    bullets: ["400 fotografías profesionales", "300 páginas a todo color", "Textos en español e inglés", "La historia de un cazador que cambió el arma por la cámara"],
    combo: ["libros-las-aves-mas-hermosas-de-colombia", "guia-de-campo-aves-de-colombia", "dona-dora-una-familia-con-alas"],
  },
  "libros-aves-valle-del-cauca": {
    alias: ["valle del cauca", "aves del valle", "dacnis"],
    persona: ["regalo", "decorar"],
    hook: "Cali, capital mundial de las aves, en +400 fotografías.",
    bullets: ["+400 fotografías de la Sociedad Vallecaucana de Ornitología", "+380 especies del departamento", "Llanura, sierra y mar"],
    combo: ["guia-aves-occidente-colombiano", "cartilla-colorear-aves-valle-cauca", "dona-dora-una-familia-con-alas"],
  },
  "binoculares-megrezo-10-42": {
    alias: ["megrezo", "binoculares baratos", "binocular economico", "binoculares para empezar"],
    persona: ["campo", "ninos"],
    hook: "El primer binocular ideal para empezar a pajarear (incluye soporte para celular).",
    bullets: ["10×42", "Soporte para celular incluido", "Resistentes a la humedad", "Despacho incluido a ciudades principales"],
    combo: ["guia-de-campo-aves-de-colombia", "accesorios-libreta-notas-pajarear-campo", "guia-aves-andes-colombianos"],
  },
  "binoculares-vortex-optics-triumph-hd-10-42": {
    alias: ["vortex triumph", "triumph", "vortex"],
    persona: ["campo"],
    hook: "Óptica HD Vortex con garantía VIP de por vida, al mejor precio de la línea.",
    bullets: ["10×42 HD totalmente multicapa", "Purgado de nitrógeno: impermeable y antiniebla", "Arnés GlassPak incluido", "Garantía Vortex de por vida"],
    combo: ["guia-de-campo-aves-de-colombia", "accesorios-libreta-notas-pajarear-campo", "guia-aves-occidente-colombiano"],
  },
  "accesorios-libreta-notas-pajarear-campo": {
    alias: ["libreta", "cuaderno", "notas de campo", "field notes"],
    persona: ["campo", "ninos", "regalo"],
    hook: "Tu bitácora de pajareo con fichas de identificación rápida.",
    bullets: ["7 páginas de consejos y herramientas", "Picos, colas, patas y plumajes", "Índice visual de órdenes y familias", "Páginas en blanco para tus registros"],
    combo: ["guia-de-campo-aves-de-colombia", "guia-aves-andes-colombianos", "binoculares-megrezo-10-42"],
  },
};

/* Guías regionales: navegación por ubicación del cliente / destino de viaje. */
window.REGIONS = [
  { id: "andes", name: "Andes", sub: "Bogotá · Medellín · Eje Cafetero · Boyacá", guide: "guia-aves-andes-colombianos", cartilla: ["cartilla-colorear-aves-cundinamarca", "cartilla-colorear-aves-antioquia", "cartilla-colorear-aves-eje-cafetero"], depts: ["Bogotá, D.C.", "Cundinamarca", "Boyacá", "Santander", "Norte de Santander", "Tolima", "Huila", "Caldas", "Risaralda", "Quindío", "Antioquia"] },
  { id: "occidente", name: "Occidente y Pacífico", sub: "Cali · Valle · Chocó · Cauca · Nariño", guide: "guia-aves-occidente-colombiano", cartilla: ["cartilla-colorear-aves-valle-cauca", "cartilla-colorear-aves-pacifico"], depts: ["Valle del Cauca", "Chocó", "Cauca", "Nariño"] },
  { id: "caribe", name: "Caribe", sub: "Barranquilla · Cartagena · San Andrés", guide: "guia-aves-caribe-colombiano", cartilla: ["cartilla-colorear-aves-caribe"], depts: ["Atlántico", "Bolívar", "Sucre", "Córdoba", "San Andrés y Providencia"] },
  { id: "sierra", name: "Sierra Nevada", sub: "Santa Marta · Minca · La Guajira", guide: "guia-aves-sierra-nevada-santa-marta", cartilla: ["cartilla-colorear-aves-caribe"], depts: ["Magdalena", "La Guajira", "Cesar"] },
  { id: "amazonia", name: "Amazonía", sub: "Leticia · Putumayo · Caquetá", guide: "guia-aves-amazonia-colombiana", cartilla: ["cartilla-colorear-aves-amazonia"], depts: ["Amazonas", "Putumayo", "Caquetá", "Guainía", "Vaupés", "Guaviare"] },
  { id: "orinoquia", name: "Orinoquía", sub: "Llanos · Meta · Casanare · Vichada", guide: "guia-aves-orinoquia-colombiana", cartilla: ["cartilla-colorear-aves-orinoquia"], depts: ["Meta", "Casanare", "Vichada", "Arauca"] },
  { id: "costarica", name: "Costa Rica", sub: "Viaje internacional", guide: "guia-aves-costa-rica", cartilla: [], depts: [] },
  { id: "panama", name: "Panamá", sub: "Viaje internacional", guide: "guia-aves-panama", cartilla: ["cartilla-colorear-aves-panama"], depts: [] },
];

/* Selector "¿Para quién es?" (buyer personas del plan de marketing). */
window.PERSONAS = [
  { id: "campo", icon: "binoculars", label: "Salgo a pajarear", sub: "Quiero identificar en campo", picks: ["guia-de-campo-aves-de-colombia", "binoculares-megrezo-10-42", "accesorios-libreta-notas-pajarear-campo"] },
  { id: "regalo", icon: "gift", label: "Es un regalo", sub: "Para alguien que ama la naturaleza", picks: ["libros-las-aves-mas-hermosas-de-colombia", "guia-ilustrada-de-los-mamiferos-de-colombia", "libros-mariposas-andinas-de-colombia"] },
  { id: "decorar", icon: "home", label: "Para mi sala o biblioteca", sub: "Un libro que se luzca", picks: ["libros-las-aves-mas-hermosas-de-colombia", "libros-mariposas-andinas-de-colombia", "libros-aves-silvestres-de-colombia"] },
  { id: "ninos", icon: "pencil", label: "Para niños", sub: "Aprender sin pantallas", picks: ["cartilla-colorear-mamiferos-colombia", "binoculares-aurosports-10x25", "accesorios-libreta-notas-pajarear-campo"] },
  { id: "ciencia", icon: "leaf", label: "Estudio o investigo", sub: "Biología, docencia, guianza", picks: ["guia-ilustrada-de-los-mamiferos-de-colombia", "guia-de-campo-aves-de-colombia", "camara-trampa-bushnell-core-s4k"] },
];

/* Reseñas reales de Google Maps (Ensifera Nature, Cali · 4,9★ · 18 opiniones). Texto textual. */
window.REVIEWS = [
  { name: "Allyson D.", when: "hace 3 meses", stars: 5, text: "Nuestro guía, John, tenía un conocimiento extraordinario de todas las aves que vimos. Incluso ha publicado varios libros sobre aves que se pueden comprar en su encantadora tienda. ¡Recomiendo muchísimo cualquier excursión con Enisfera Nature!" },
  { name: "Augusto I.", when: "hace 2 años", stars: 5, text: "Lindisimo local, encontrará infinidad de artículos como las guías de aves, binoculares, botellas, mugs, camisetas, ilustraciones y lógico también fotos para adornar sus hogares y oficinas." },
  { name: "Porque la Casa Pica", when: "hace 3 meses", stars: 5, text: "Una experiencia realmente hermosa en Cali. Ensifera Nature es un lugar perfecto para conectarse con la naturaleza y descubrir la gran diversidad de aves que tenemos en nuestra ciudad." },
  { name: "Adrián A.", when: "hace 5 meses", stars: 5, text: "Su equipo se caracteriza por una auténtica pasión por compartir el extraordinario patrimonio natural de Colombia." },
  { name: "Kay F.", when: "hace 1 mes", stars: 5, text: "¡Guau! ¡Qué increíble excursión de observación de aves! El guía nos llevó al mejor lugar para ver aves en Cali. Además, es como un Google andante; sabe todo sobre las aves y su entorno." },
  { name: "Andoni L.", when: "hace 10 meses", stars: 5, text: "Excelente sitio de articulos de aviturismo" },
  { name: "Tatiana L.", when: "hace 1 año", stars: 5, text: "Muy buena la experiencia del avistamiento de aves por el río Cali. Las indicaciones del guía fueron muy claras y completas. Plan 100% recomendado!" },
  { name: "Daniel M.", when: "hace 2 años", stars: 5, text: "Excelente lugar para hacer Tours de avistamiento de aves y comprar souvenirs. Súper recomendado." },
  { name: "Renée H.", when: "hace 10 meses", stars: 5, text: "Qué privilegio fue hoy! Muchas gracias por todo! Nunca me voy a olvidar de este día. ❤️❤️" },
];

window.FAQ = [
  { q: "¿Cuánto cuesta el envío y cuánto demora?", a: "El envío está incluido a las principales ciudades del país. Entregamos en 1 a 3 días hábiles en ciudades principales y de 3 a 6 en el resto de municipios. Al elegir tu municipio en el pago verás el costo exacto antes de pagar." },
  { q: "¿Qué medios de pago aceptan?", a: "Tarjeta crédito o débito, PSE, Nequi/Bancolombia y pago a cuotas. En ciudades principales también puedes pagar contra entrega. El pago se procesa en una pasarela certificada; Ensifera nunca ve los datos de tu tarjeta." },
  { q: "¿Es seguro comprar aquí?", a: "Somos la editorial de la Guía de campo de las Aves de Colombia (+35.000 ejemplares vendidos), con tienda física en Cali y 4,9★ en Google. Recibes confirmación por WhatsApp y correo, y número de guía para seguir tu pedido." },
  { q: "¿Las guías están actualizadas?", a: "Sí. La Guía de campo usa la taxonomía eBird/Clements (octubre 2022) y las guías regionales siguen la taxonomía Clements/eBird, con códigos QR que enlazan recursos en línea." },
  { q: "¿Puedo enviarlo como regalo?", a: "Sí. En el pago marca “Es un regalo”: lo empacamos, incluimos tu mensaje en una tarjeta y no ponemos el precio en el paquete." },
  { q: "¿Emiten factura electrónica?", a: "Sí. En el pago puedes pedir factura electrónica a nombre de persona natural o empresa (NIT)." },
];

/* Línea base REAL de los reportes diarios de pauta (julio 2026) para el CRM. */
window.BASELINE = {
  period: "Julio 2026 · reportes diarios de pauta (Mercately + Meta)",
  days: [
    { d: "07-jul", spendCOP: 50436, convs: 27, sales: 0, costConv: 1868 },
    { d: "10-jul", spendCOP: 46296, convs: 21, sales: 0, costConv: 2205 },
    { d: "17-jul", spendCOP: 82248, convs: 23, sales: 0, costConv: 3576 },
    { d: "26-jul", spendCOP: 90891, convs: 41, sales: 200000, costConv: 2217 },
  ],
  agents: ["Yuli P.", "Sergio Q.", "Laura L.", "Carolina G.", "Juliana S.", "Sede Cali", "Sede Medellín", "Sede Bogotá"],
  convRate: [0.037, 0.0476, 0.0435, 0.0244],
};

/* ===== Aprendido de la bandeja real de Meta Business Suite (dic-2026) =====
   Guiones que hoy usan los asesores (Yuli, Sergio, equipo Mullan) y que Ensi replica. */
window.PROMOS = {   // confirm:true — precios de promo que los asesores ofrecen por WhatsApp
  "guia-de-campo-aves-de-colombia": { price: 199800, compare: 219800 },
};
window.GIFTS = {    // real: obsequios que mencionan los asesores
  "guia-de-campo-aves-de-colombia": "Forro, postal y una cartilla de colorear regional a tu elección",
  "guia-field-guide-to-the-birds-of-colombia": "Forro, postal y una cartilla de colorear regional a tu elección",
  "guia-ilustrada-de-los-mamiferos-de-colombia": "Forro protector, postal y cartilla de colorear de mamíferos",
};
window.GIFT_CARTILLAS = ["Antioquia", "Cundinamarca", "Eje Cafetero", "Caribe", "Pacífico", "Amazonía", "Orinoquía", "Valle del Cauca", "Nariño"];
window.ADVISOR_INSIGHTS = {
  source: "Bandeja de Meta Business Suite de Ensifera Editores (Instagram + WhatsApp), leída el 1-dic-2026",
  scripts: [
    "Ficha corta con emojis: 📘 producto + 3 datos · 💰 precio (antes) · 🎁 obsequio · 🚚 envío gratis · ¿Desde qué ciudad nos escribes? 😊",
    "Cierre: “¿Te envío los datos para pagar y separamos tu guía hoy? 😊”",
    "Datos de envío que piden: nombre completo, cédula, ciudad, dirección con barrio y referencias, celular y correo",
    "Objeción frecuente: “¿La Guía de Colombia trae todas las especies de la de los Andes?” → Sí, trae las aves de todo el país",
    "Seguimiento manual con etiquetas: “seguimiento”, “Pendiente pago”, “Pago Realizado”",
  ],
  frictions: [
    "Una pregunta del sábado en la tarde se respondió el lunes en la mañana (~41 h); en ese lapso se perdió el impulso",
    "Mismo mensaje promocional enviado dos veces por asesores distintos al mismo cliente",
    "Pago por transferencia + pantallazo del comprobante: paso manual y lento",
    "Fuera de horario solo hay respuesta automática que remite a ensifera.co, sin asesorar",
    "Precio “a secas” sin indagar (p. ej. “tiene un costo de $349.800”) y el cliente queda en Visto",
    "La ficha-plantilla se responde con “Muchas gracias” y la conversación se enfría hasta el día siguiente",
    "Se envía el catálogo en PDF sin preguntar qué busca el cliente",
    "Cliente que comparaba con la guía de Ayerbe se fue sin que nadie preguntara qué le gustaba de esas ilustraciones",
    "Clientes con intención alta (“Hola! deseo adquirir la guía…”, mensaje del anuncio) reciben la ficha + “¿desde qué ciudad?” y quedan en Visto: se les hace trabajar en vez de cerrar",
    "El seguimiento es “¿sigues con nosotros?”, sin aportar nada nuevo que reactive la conversación",
    "Llegan extranjeros que escriben en inglés y solo reciben el saludo automático en español",
    "Mensaje automático de bienvenida + saludo del asesor + ficha = 3 mensajes antes de responder la pregunta real (“¿tienen punto físico?”)",
  ],
};
for (const [h, pr] of Object.entries(window.PROMOS)) { const p = (window.CATALOG || []).find((x) => x.handle === h); if (p) { p.compare = pr.compare; p.price = pr.price; } }
