/* ==========================================================================
   ENSI · Asistente de ventas de Ensifera
   - Motor conversacional determinístico (funciona sin servidor ni API key)
     construido sobre el catálogo real + fichas KB + políticas + objeciones de
     los asesores. Siempre: empatía → respuesta concreta → prueba → 1 pregunta.
   - Modo IA opcional: si window.ENSI_LLM_ENDPOINT existe, delega en el backend
     (Claude) con el prompt de docs/ENSI_SYSTEM_PROMPT.md y usa este motor de
     respaldo si falla.
   - createEngine() no toca el DOM: lo reutiliza el simulador de WhatsApp del CRM.
   ========================================================================== */
(() => {
  "use strict";
  const CAT = window.CATALOG, KB = window.KB, P = window.POLICY, B = window.BRAND;
  const byH = Object.fromEntries(CAT.map((p) => [p.handle, p]));
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[¿?¡!.,;:()"]/g, " ").replace(/\s+/g, " ").trim();
  const fmt = (n) => "$" + Math.round(n).toLocaleString("es-CO");
  const has = (t, re) => re.test(t);
  const CITIES = () => Object.entries(window.COLOMBIA || {}).flatMap(([d, cs]) => cs.map((c) => ({ c, d, n: norm(c) })));

  /* -------- intents (orden = prioridad) -------- */
  const I = {
    complaint: /\b(no (me )?ha llegado|reclamo|queja|mal estado|llego (roto|dañado|danado)|me estafaron|fue una estafa|son unos estafadores|me robaron|devolver mi dinero|pesimo)\b/,
    human: /\b(asesor|asesora|humano|una persona|alguien real|hablar con alguien|llamar|llamada|whatsapp|wasap|wpp)\b/,
    buy: /\b(lo quiero|la quiero|los quiero|me lo llevo|me la llevo|quiero comprar|quiero pedir|como (compro|pago|hago el pedido)|hacer el pedido|comprar(lo|la)?|listo,? (lo|la) compro|ordenar|separar|apartar)\b/,
    later: /\b(lo (voy a )?pens|la (voy a )?pens|dejame pensar|despues|luego|mas adelante|otro dia|no estoy segur|consultar(lo)? con|le pregunto a|cuando me paguen|quincena|ahorita no|por ahora no)\b/,
    expensive: /\b(caro|cara|costos|muy alto|mucha plata|no me alcanza|presupuesto|economic|barat|descuento|promo|rebaja|oferta|precio especial|cupon)\b/,
    trust: /\b(estafa|es real\b|confiable|es seguro|seguridad|fraude|es real|son reales|confiar|confio|garantia|devoluci|cambio|si llega|me llega)\b/,
    app: /\b(app|aplicacion|merlin|ebird|celular|google lens|inaturalist|internet|digital|pdf)\b/,
    updated: /\b(actualizad|edicion|nueva version|taxonomia|ultima|vieja|reciente)\b/,
    english: /\b(ingles|english|extranjer|gringo|turista)\b/,
    invoice: /\b(factura|nit|empresa|rut|cuenta de cobro)\b/,
    wholesale: /\b(por mayor|al mayor|mayorista|para (el|un|mi|nuestro) colegio|para la universidad|para (los|mis|nuestros) (estudiantes|alumnos)|trabajan con (colegios|universidades|librerias)|institucion|biblioteca publica|distribuidor|soy (una )?libreria|para (mi|la) libreria|varias unidades|cantidad|por volumen|para un grupo|para el grupo|para mi grupo)\b/,
    tours: /\b(tour|tours|excursion|salida guiada|avistamiento guiado|guia turistico)\b/,
    store: /\b(punto de venta|punto fisico|en fisico|donde (puedo )?(comprar|conseguir)|tienda fisica|tienda|direccion|donde (estan|quedan|queda)|ubicad|visitar|horario|abren|cierran|local)\b/,
    shipping: /\b(envio|envios|enviar|envian|domicilio|llega|llegan|demora|tarda|dias|despach|transportadora|a mi casa|recoger)\b/,
    payment: /\b(pago|pagar|tarjeta|credito|debito|pse|nequi|daviplata|contra ?entrega|efectivo|cuotas|addi|transferencia|bancolombia|consignar)\b/,
    price: /\b(precio|cuanto (vale|cuesta|es|sale|tiene)|valor|costo|vale|cuestan|valen)\b/,
    gift: /\b(regalo|regalar|cumple|navidad|aniversario|papa|mama|padre|madre|esposo|esposa|novio|novia|amigo|amiga|grado|sorpresa|abuelo|abuela|jefe)\b/,
    kids: /\b(nino|nina|ninos|hijo|hija|sobrin|infantil|colorear|pequeno|chiquito|escolar)\b/,
    decor: /\b(sala|decorar|decoracion|biblioteca|mesa de centro|lujo|exhibir|bonito|hermoso|fotograf)\b/,
    field: /\b(pajarear|pajareo|avistamiento|identificar|campo|salida|birding|birdwatch|observar aves|aviturismo|mochila)\b/,
    science: /\b(biolog|estudiante|docente|profesor|investig|tesis|monitoreo|ecolog|universidad)\b/,
    binos: /\b(binocular|binoculares|prismatico|vortex|bushnell|aumento|10x42|8x42|optica|telescopio|camara trampa)\b/,
    compare: /\b(diferencia|cual es mejor|comparar|vs|versus|cual me recomiendas|cual elijo|no se cual|ayudame a elegir|ayuda para elegir|recomiendame|que me recomiendas)\b/,
    thanks: /\b(gracias|muy amable|super|perfecto|genial|excelente|chevere|bacano)\b/,
    greet: /^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|ola|saludos|que tal|buen dia)\b/,
    yes: /^(si|sii|claro|dale|ok|listo|de una|bueno|va|perfecto|me parece)\b/,
    no: /^(no|nop|nel|no gracias)\b/,
  };
  // Las raíces ("pens", "economic", "fotograf"…) deben poder continuar: quitamos el \b final.
  for (const k of Object.keys(I)) if (!["yes", "no", "greet"].includes(k)) I[k] = new RegExp(I[k].source.replace(/\\b$/, ""));
  const ACC = { papa: "papá", mama: "mamá" };

  function findProducts(t) {
    const hits = [];
    for (const [h, k] of Object.entries(KB)) { const s = k.alias.reduce((a, al) => a + (t.includes(norm(al)) ? norm(al).length : 0), 0); if (s) hits.push({ h, s: s + 5 }); }
    for (const p of CAT) {
      if (hits.some((x) => x.h === p.handle)) continue;
      const words = norm(p.title).split(" ").filter((w) => w.length > 4 && !["guia", "colombia", "colombiana", "colombiano", "binoculares", "cartilla", "colorear", "libro", "libros", "campo", "pajarear", "notas", "field", "guide", "birds", "ilustrada", "regional", "celular", "soporte", "optics", "negro", "negra"].includes(w) && !/^\d+x\d+$/.test(w));
      let s = words.filter((w) => t.includes(w)).length;
      if (s && p.cat === "ninos" && !/cartilla|colorear|nino|nina/.test(t)) s -= 0.6;
      if (s && p.cat === "guias" && /guia/.test(t)) s += 0.5;
      if (s > 0) hits.push({ h: p.handle, s });
    }
    return hits.sort((a, b) => b.s - a.s).map((x) => byH[x.h]);
  }
  function findRegion(t) {
    for (const r of window.REGIONS) if (t.includes(norm(r.name)) || r.depts.some((d) => t.includes(norm(d)))) return r;
    const aliases = { andes: "andes", llanos: "orinoquia", "santa marta": "sierra", minca: "sierra", leticia: "amazonia", amazonas: "amazonia", choco: "occidente", pacifico: "occidente", cali: "occidente", "eje cafetero": "andes", bogota: "andes", medellin: "andes", cartagena: "caribe", barranquilla: "caribe", "san andres": "caribe", "costa rica": "costarica", panama: "panama" };
    for (const [k, v] of Object.entries(aliases)) if (t.includes(k)) return window.REGIONS.find((r) => r.id === v);
    return null;
  }
  function findCity(t) {
    // un destino de viaje ("voy a viajar a Santa Marta") no es la ciudad de envío
    t = t.replace(/\b(viajar|viaje|viajo|voy|vamos|ir|visitar|paseo|conocer)( de paseo)? (a|al|para|por) [a-z ]+?(?=\b(y|en|el|la|con|para|soy|vivo|desde)\b|$)/g, " ");
    // "voy a viajar a Santa Marta, soy de Bogotá": la ciudad de envío es donde vive
    const home = t.match(/(?:soy de|vivo en|estoy en|desde|enviar(?:lo|la)? a|envio a|me lo envian a|me la envian a)\s+([a-z ]{3,30})/);
    if (home) { const c = findCity0(home[1]); if (c) return c; }
    return findCity0(t);
  }
  function findCity0(t) {
    const REG = new Set(["los andes", "andes", "caribe", "amazonas", "pacifico", "orinoquia", "la montana", "colombia", "mamiferos", "la union", "la vega", "el campo"]);
    const list = CITIES().filter((o) => o.n.length > 3 && !REG.has(o.n) && new RegExp("\\b" + o.n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(t));
    if (/\bbogota\b/.test(t) && !list.length) return { c: "Bogotá, D.C.", d: "Bogotá, D.C.", n: "bogota" };
    return list.sort((a, b) => b.n.length - a.n.length)[0] || null;
  }
  function parseBudget(t) {
    const m = t.match(/(\d{2,3})\s?(mil|k)\b/) || t.match(/\$?\s?(\d{1,3}(?:[.\s]\d{3})+|\d{5,7})/);
    if (!m) return null;
    let n = m[2] ? +m[1] * 1000 : +String(m[1]).replace(/\D/g, "");
    return n >= 10000 && n <= 10000000 ? n : null;
  }
  const isMain = (city) => P.mainCities.some((c) => norm(c).startsWith(norm(city)));

  /* =======================================================================
     ENGINE · conversación consultiva (descubrir → recomendar con porqué → cerrar)
     Reglas aprendidas de la bandeja real: el precio "a secas" deja al cliente en
     "Visto"; la ficha-plantilla se responde con "Muchas gracias" y se enfría.
     Ensi responde lo que le preguntan en 1-2 líneas y hace UNA pregunta para
     entender el porqué; con 2 datos ya recomienda, explica por qué y da un tip.
     ======================================================================= */
  function createEngine(opts = {}) {
    const channel = opts.channel || "web"; // web | whatsapp
    const S = Object.assign({ who: null, use: null, level: null, where: null, likes: null, age: null, interest: [], product: null, name: null, city: null, budget: null, turns: 0, used: {}, objections: [], phoneAsked: false, phone: null, lastQ: null, recommended: null, pendingCombo: null, felt: {}, storyUsed: {}, faqSeen: [], offered: [], rel: null, adProduct: opts.ad || null, greeted: false }, opts.state || {});
    /* Tipo de entrada: "organic" (llega solo: web directa o WhatsApp sin anuncio) o "ad"
       (Click to WhatsApp o web desde pauta). Orgánico → saludo cordial completo siempre;
       pauta → saludo breve y respuesta directa a la pregunta del anuncio.
       adGreeting = Meta ya envió el "saludo automático" del anuncio (precio + "¿en qué ciudad?"). */
    S.entry = S.entry || opts.entry || (opts.ad ? "ad" : "organic");
    if (opts.adGreeting && !S.adIntro) { S.adIntro = true; S.lastQ = "city"; if (opts.ad) S.product = opts.ad; }
    const pick = (key, arr) => { const u = (S.used[key] = S.used[key] || 0); S.used[key]++; return arr[u % arr.length]; };
    const nm = () => (S.name ? `, ${S.name}` : "");
    const P = window.POLICY;
    /* Estilo WhatsApp: burbujas cortas (1–3 líneas), máx. 2 por turno, una sola pregunta. */
    const T1 = (p) => p && `**${p.title.replace(/\s*[+–-]\s*soporte.*$/i, "")}**`;
    const price = (p) => `${fmt(p.price)}${p.compare ? ` (antes ${fmt(p.compare)})` : ""}`;
    const gift = (p) => (p && window.GIFTS_SHORT && window.GIFTS_SHORT[p.handle]) || "";
    const short = (p) => {
      if (!p) return "";
      const k = (window.SHORT || {})[p.handle] || (KB[p.handle] || {}).hook;
      if (k) return k.replace(/\.$/, "");
      // descripción del catálogo: primera frase útil, cortada en palabra completa
      const first = String(p.desc || "").split(/\n|(?<=\.)\s/).map((x) => x.trim()).find((x) => x.length > 25 && !/^caracter/i.test(x)) || "";
      const cut = first.length > 85 ? first.slice(0, 85).replace(/\s+\S*$/, "") + "…" : first.replace(/\.$/, "");
      return cut || { guias: "guía de campo liviana con las aves de la zona", optica: "binoculares para pajarear", ninos: "para colorear y aprender jugando", mesa: "libro de gran formato", accesorios: "accesorio de campo" }[p.cat] || "";
    };
    const cityN = () => String(S.city || "").replace(/,\s*D\.?C\.?$/i, "");
    const ship = () => (S.city ? (isMain(S.city) ? `a ${cityN()} llega gratis en ${P.etaMain}` : `a ${cityN()} el envío vale ${fmt(P.otherCityFee)} y llega en ${P.etaOther}`) : "envío gratis a ciudades principales");
    const Ship = () => ship().replace(/^./, (c) => c.toUpperCase());
    const close = (p) => (channel === "web" ? ["Agregarla al carrito", "¿Cómo es por dentro?", "Tengo otra pregunta"] : ["Envíame el link de pago", "¿Cómo es por dentro?", "Tengo otra pregunta"]);
    const closeQ = () => (channel === "web" ? "¿Te la agrego al carrito?" : "¿Te envío el link de pago?");
    const ACC = { papa: "papá", mama: "mamá" };
    const low = (q) => q.replace(/^(¿?)(.)/, (m, a, b) => a + b.toLowerCase());
    /** Saludo espejo: si el cliente dice "buenas tardes", respondemos igual. */
    const hello = (t) => (/buenos dias|buen dia/.test(t || "") ? "¡Buenos días" : /buenas tardes/.test(t || "") ? "¡Buenas tardes" : /buenas noches/.test(t || "") ? "¡Buenas noches" : /^buenas/.test(t || "") ? "¡Buenas" : "¡Hola");
    /** Une dos textos en una burbuja si quedan cortos; si no, devuelve dos burbujas. */
    function two(a, b, extra = {}) {
      if (!b) return [{ text: a, ...extra }];
      if (!a) return [{ text: b, ...extra }];
      if ((a + b).length <= 200) return [{ text: a + "\n" + b, ...extra }];
      const { chips, ...rest } = extra;
      return [{ text: a, ...rest }, { text: b, chips }];
    }

    /* ---- preguntas de descubrimiento (una a la vez, cortas) ---- */
    const Q = {
      who: { a: ["¿Es para ti o para regalar?", "¿La buscas para ti o es un regalo?"], chips: ["Es para mí", "Es un regalo", "Para un niño"] },
      use: { a: ["¿La usarás en salidas de campo o más en casa?", "¿Para la mochila o para la biblioteca? 😄"], chips: ["Para salir a campo", "Para la casa", "Para estudiar/enseñar"] },
      level: { a: ["¿Ya pajareas o estás empezando?", "¿Ya pajareas o apenas te estás antojando? 🐦"], chips: ["Estoy empezando", "Ya pajareo", "Soy guía/profesional"] },
      where: { a: ["¿Por qué zona sueles salir?", "¿Pajareas cerca de tu ciudad o vas a viajar?"], chips: ["Cerca de mi ciudad", "Voy a viajar", "Por todo el país"] },
      likes: { a: ["¿Qué le gusta más: salir al campo o un libro lindo para la casa?", "¿Es más de salir a caminar o de hojear un buen libro en la sala?"], chips: ["Sale al campo", "Le gustan los libros bonitos", "Ama los animales en general"] },
      age: { a: ["¿Qué edad tiene?", "¿Cuántos años tiene el peque?"], chips: ["Menos de 7", "7 a 12", "Más de 12"] },
      city: { a: ["¿A qué ciudad te lo enviamos? 😊", "¿Desde qué ciudad nos escribes?"], chips: ["Bogotá", "Medellín", "Cali", "Otra ciudad"] },
    };
    function nextQ() {
      const order = S.who === "regalo" ? ["likes", "city"] : S.who === "nino" ? ["age", "city"] : S.who === "ciencia" ? ["city"] : S.who === "yo" ? ["use", S.use === "campo" ? "level" : null, S.use === "campo" ? "where" : null, "city"] : ["who"];
      const k = order.filter(Boolean).find((k) => !S[k === "use" ? "use" : k]);
      return k || null;
    }
    function ask(k) { if (!k) return null; S.lastQ = k; let q = pick("q_" + k, Q[k].a); return { q, chips: Q[k].chips }; }
    const ready = () => (S.who === "regalo" && S.likes) || (S.who === "nino" && S.age) || (S.who === "yo" && S.use && (S.use !== "campo" || S.level)) || S.who === "ciencia";

    /* ---- interpretar respuestas cortas según lo último que preguntamos ---- */
    function readSlots(t, raw) {
      S._slotHit = /(para mi|es para mi|regalo|regalar|para un nino|nino|nina|hijo|hija|sobrin|campo|salir|mochila|caminar|casa|sala|biblioteca|libros bonitos|hojear|empez|principiante|ya pajareo|experiencia|profesional|soy guia|biolog|profesor|docente|estudiant|ensenar|ama los animales|animales en general|menos de 7|7 a 12|mas de 12|\d+ anos|cerca de mi ciudad|voy a viajar|todo el pais|varias regiones|primera vez|nunca|alguna vez|seguido)/.test(t);
      // "es para mí" dicho explícitamente corrige lo que Ensi suponía (p. ej. que era un regalo)
      if (/^(es )?para mi( mismo| misma)?$|^es para mi\b|^(lo|la) quiero para mi/.test(t)) { if (S.who && S.who !== "yo") { S.likes = null; S.recommended = null; } S.who = "yo"; }
      else if (/\b(para mi|es para mi|mio|mia|yo mismo|yo misma|personal)\b/.test(t)) S.who = S.who || "yo";
      const consult = /(consultar|preguntar|hablar|decidir|comentar|ver)(lo|la)? (con|a) (mi|la|el|mis)/.test(t);
      if (!consult && (I.gift.test(t) || /\bpara (mi|un|una) (amig|herman|prim|ti[oa]|suegr|novi|espos|jef|profe|compañer|papa|mama|abuel|cunad)/.test(t))) S.who = "regalo";
      if (I.kids.test(t)) S.who = /para mi hij|mi hij|sobrin|nino|nina|niño|peque/.test(t) ? "nino" : S.who;
      if (I.science.test(t) || /(para estudiar|ensenar|para clase|para mis estudiantes|para mis alumnos)/.test(t)) { if (S.who === "regalo") S.likes = S.likes || "campo"; else { S.who = S.who || "ciencia"; S.use = S.use || "estudio"; } }
      if (I.field.test(t) || /sale al campo|salir a campo|mochila|caminar/.test(t)) { if (S.who === "regalo") S.likes = "campo"; else { S.use = "campo"; S.who = S.who || "yo"; } }
      if (/(para la casa|en casa|mi casa|sala|biblioteca|libros bonitos|libro lindo|hojear|decorar|exhibir|coleccion)/.test(t)) { if (S.who === "regalo") S.likes = "casa"; else { S.use = "casa"; S.who = S.who || "yo"; } }
      if (/ama los animales|animales en general|mamifer/.test(t)) { S.interest.push("mamiferos"); if (S.who === "regalo") S.likes = S.likes || "animales"; }
      if (/(empezando|empiezo|empezar|comenzar|iniciarme|principiante|nuevo|nueva|apenas|antojando|no se nada|primera vez)/.test(t)) S.level = "inicio";
      if (/(ya pajareo|llevo|experiencia|hace (años|tiempo)|profesional|guia de aves|soy guia|ornitolog)/.test(t)) S.level = "experto";
      const age = t.match(/\b(\d{1,2})\s*(anos|ano|añitos)?\b/);
      if (age && (S.lastQ === "age" || age[2])) S.age = +age[1];
      if (/menos de 7/.test(t)) S.age = 5; if (/7 a 12/.test(t)) S.age = 9; if (/mas de 12/.test(t)) S.age = 13;
      if (/(cerca de mi ciudad|por aca|alrededores)/.test(t)) S.where = "local";
      if (/(por todo el pais|varias regiones|todo colombia|viajo mucho)/.test(t)) S.where = "pais";
      if (/(voy a viajar|de viaje|viaje)/.test(t)) S.where = S.where || "viaje";
      if (/(me encantan|me gustan|amo|me fascinan) (las aves|los pajaros|la naturaleza)/.test(t)) S.who = S.who || "yo";
      if (/aves/.test(t)) S.interest.push("aves"); if (/mariposa/.test(t)) S.interest.push("mariposas");
      if (S.lastQ === "who" && /^(yo|mia|mio|para mi)$/.test(t)) S.who = "yo";
      const relM = t.match(/\bpara (?:mi|un|una) (papa|mama|padre|madre|esposo|esposa|novio|novia|abuelo|abuela|hermano|hermana|hijo|hija|suegro|suegra|jefe|jefa|amigo|amiga|profe|profesor|profesora|sobrino|sobrina)\b/);
      if (relM) S.rel = "tu " + (ACC[relM[1]] || relM[1]);
      if (/(hijo|hija|nino|nina|ninos|sobrin|nietos?)/.test(t)) S.kidsHome = true;
    }

    /* ---- empatía: reconocer lo que el cliente cuenta (una vez por tema, una frase corta) ---- */
    const FEEL = [
      ["sick", /(enferm|hospital|cancer|quimio|lo operaron|la operaron|cirugia|recuperando|incapacitad)/, () => "Lo siento mucho 💚 Un regalo así acompaña bonito."],
      ["loss", /(fallecio|murio|perdi a mi|duelo|en memoria de)/, () => "Lamento mucho tu pérdida 🙏"],
      ["retire", /(jubil|pensionad|me retire)/, () => "¡Qué etapa tan bonita para empezar! 🌿"],
      ["trip", /(luna de miel|vacaciones|voy a viajar|me voy de viaje|viaje a|viajo a|de paseo a)/, () => "¡Qué emoción ese viaje! ✈️"],
      ["love", /(me encantan las aves|amo (las aves|los pajaros)|me fascinan (las aves|los pajaros)|me gustan mucho las aves|loc[oa] por las aves)/, () => "¡Somos dos enamorados de las aves! 🐦"],
      ["passion", /(le encantan|\bama\b|le fascinan|loc[oa] por|obsesionad).*(aves|pajaros|animales|naturaleza|mariposas|dinosaurios)/, () => "¡Qué bonito! 💚"],
      ["newbie", /(no se nada|no se mucho|me da pena|soy nuev|primera vez|apenas empiezo|no conozco nada)/, () => "¡Todos empezamos así! 😄"],
      ["rush", /(urgente|para manana|lo necesito ya|lo antes posible|esta misma semana|tengo afan)/, () => "¡Te ayudo a que llegue a tiempo! ⏱️"],
      ["date", /(cumple|aniversario|grado|graduacion|dia del padre|dia de la madre|amor y amistad)/, () => "¡Qué lindo detalle! 🎁"],
      ["xmas", /(regalo de navidad|aguinaldo|regalo de fin de ano|regalo de diciembre|para regalar en navidad|de navidad para)/, () => "¡Qué buen regalo de Navidad! 🎄"],
      ["parent", /\bpara (mi|mis) (papa|mama|padre|madre|abuelo|abuela|papas|padres)\b/, () => `¡Qué bonito detalle para ${S.rel || "ellos"}! 💚`],
      // cualquier persona a la que le regala (suegra, jefe, amiga…): se reconoce
      ["rel", /\bpara (mi|un|una) (esposo|esposa|novio|novia|hermano|hermana|suegro|suegra|jefe|jefa|amigo|amiga|profe|profesor|profesora|sobrino|sobrina|hijo|hija|tio|tia|prima|primo)\b/, () => `¡Qué lindo detalle para ${S.rel || "esa persona"}! 🎁`],
      ["thesis", /(tesis|trabajo de grado|practica de campo|monitoreo)/, () => "¡Ánimo con ese trabajo! 📚"],
      ["moved", /(me mude|me acabo de mudar|nuev[oa] en la ciudad|recien llegad)/, () => "¡Qué bueno ese cambio! 🏡"],
      ["stress", /(estresad|necesito desconectar|salud mental|ansiedad)/, () => "Pajarear es de lo mejor para desconectarse 🌿"],
      ["tight", /(plata (esta )?justa|mes dificil|ando corto|esta dificil la cosa)/, () => "Te entiendo, busquemos algo cómodo."],
    ];
    // Lo más personal primero (salud, duelo, familia, la fecha) antes que gustos o logística.
    const PRIO = ["sick", "loss", "parent", "date", "rel", "xmas", "retire", "thesis", "moved", "stress", "tight", "trip", "newbie", "love", "passion", "rush"];
    FEEL.sort((a, b) => PRIO.indexOf(a[0]) - PRIO.indexOf(b[0]));
    function feel(t) {
      const hit = FEEL.filter(([k, re]) => !S.felt[k] && re.test(t));
      if (!hit.length) return "";
      hit.forEach(([k]) => (S.felt[k] = 1));
      if (hit[0][0] === "parent" && hit[1] && hit[1][0] === "date") return `¡Qué bonito detalle para ${S.rel || "ellos"}! 💚`;
      return hit[0][2]();
    }
    /** Historia corta (caso de cliente o del equipo); máx. 2 por conversación. */
    function story(k) { const st = window.STORIES || {}; if (!k || !st[k] || S.storyUsed[k] || Object.keys(S.storyUsed).length >= 2) return ""; S.storyUsed[k] = 1; return st[k]; }
    /* ---- FAQs: proponer la siguiente pregunta útil y responderla directo ---- */
    const birdGuide = (p) => !p || (p.cat === "guias" && !/mamifer/.test(p.handle));
    const faqList = (p) => [...((window.PFAQ || {})[p ? p.cat : "guias"] || []), ...((window.PFAQ || {}).all || [])].filter((f) => birdGuide(p) || !["regional", "names"].includes(f.k));
    function faqChip(p) { const f = faqList(p).find((x) => !S.faqSeen.includes(x.k)); return f ? f.label : null; }
    function faqAnswer(f, p) {
      if (f.k === "songs") return p && p.handle === "libros-las-aves-mas-hermosas-de-colombia" ? "¡Sí! Trae QR con los cantos: los escaneas y suenan mientras ves la foto 🎶" : "Este va por la fotografía; el que trae QR con cantos es **Las Aves más Hermosas de Colombia** 🎶";
      if (f.k === "warranty") return p && /vortex/.test(p.handle) ? "Sí: garantía Vortex de por vida, incluso si se dañan por accidente." : "Sí, garantía del fabricante, y te acompañamos en cualquier gestión.";
      if (f.k === "size" && p && p.cat === "guias" && !birdGuide(p)) return "Sí, es formato de guía de campo, para la mochila.";
      if (f.k === "size" && p && p.cat === "mesa") { const b = ((KB[p.handle] || {}).bullets || []).find((x) => /×/.test(x)); return b ? `${b}, pasta dura.` : f.a; }
      return f.a;
    }
    function withFaq(chips, p) { const c = faqChip(p); return c && chips.length < 4 && !chips.includes(c) ? [...chips, c] : chips; }
    /* ---- upsell: solo si hay una razón de uso real según lo que contó el cliente ---- */
    function upsellFor(p) {
      if (!p) return null;
      const U = window.UPSELL || {}, list = U[p.handle] || U["cat:" + p.cat] || [];
      const reg = S.region && window.REGIONS.find((r) => r.id === S.region);
      const ctx = { campo: S.use === "campo", inicio: S.level === "inicio", experto: S.level === "experto", regalo: S.who === "regalo", nino: S.who === "nino" || S.kidsHome, casa: S.use === "casa" || S.likes === "casa", region: !!reg, binos: S.interest.includes("binos") || S.interest.includes("optica"), ciencia: S.who === "ciencia" || S.use === "estudio" };
      for (const u of list) {
        if (u.when && !u.when.split("|").some((w) => (w[0] === "!" ? !ctx[w.slice(1)] : ctx[w]))) continue;
        let h = u.h;
        if (h === "@region") h = reg && reg.guide;
        if (h === "@kidmore") {
          // la cartilla de la región donde vive el niño: reconoce las aves que ve en su parque
          const cn = norm(S.city || ""), loc = { medellin: "antioquia", bogota: "cundinamarca", cali: "valle", pereira: "eje-cafetero", manizales: "eje-cafetero", armenia: "eje-cafetero", barranquilla: "caribe", cartagena: "caribe", "santa marta": "caribe", villavicencio: "orinoquia", leticia: "amazonia", buenaventura: "pacifico", quibdo: "pacifico" };
          const want = Object.entries(loc).find(([c]) => cn.startsWith(c));
          const pool = CAT.filter((x) => x.cat === "ninos" && x.handle !== p.handle && !S.offered.includes(x.handle) && !/panama/.test(x.handle));
          h = ((want && pool.find((x) => x.handle.includes(want[1]))) || pool[0])?.handle;
        }
        if (!h || h === p.handle || S.offered.includes(h) || !byH[h]) continue;
        if ((S.priceSensitive || S.objections.includes("precio")) && byH[h].price > p.price * 0.5) continue;
        return { p: byH[h], why: u.why };
      }
      return null;
    }
    function upsellLine(u) {
      const d = P.comboDiscount; S.offered.push(u.p.handle); S.pendingUpsell = u.p.handle; S.lastQ = "upsell";
      return `💡 Te sugiero sumar ${T1(u.p)}: ${u.why}. Junto te queda en ${fmt(u.p.price * (1 - d))} (ahorras ${fmt(u.p.price * d)}).`;
    }

    /* ---- recomendación con porqué corto + tip ---- */
    function decide() {
      const R = (h, why, tip, extra) => ({ p: byH[h], why, tip, extra: (extra || []).map((x) => byH[x]).filter(Boolean) });
      const up0 = S.userProduct && byH[S.userProduct];
      // si lo que el cliente mira es justo lo que recomendaríamos, usamos el porqué específico de su caso
      if (up0) { const sv = S.userProduct; S.userProduct = null; const base = decide(); S.userProduct = sv; if (base.p && base.p.handle === up0.handle) return base; }
      const up = up0;
      if (up) {
        const k = KB[up.handle] || {};
        const fits = (up.cat === "mesa" && (S.use === "casa" || (S.who === "regalo" && S.likes !== "campo"))) ||
          (up.cat === "guias" && S.who !== "regalo" && (S.use === "campo" || S.use === "estudio" || S.who === "ciencia")) ||
          (up.cat === "optica" && S.use === "campo") || (up.cat === "ninos" && S.who === "nino");
        if (fits) {
          const why = S.who === "regalo" ? `es un regalo que se recuerda: ${short(up)}` : S.use === "casa" ? `es ideal para disfrutar en casa: ${short(up)}` : short(up);
          const tip = up.cat === "mesa" ? "Tip: si es regalo, va con tarjeta y sin precio 🎁" : up.cat === "guias" ? "Tip: con la libreta de campo se aprende el doble de rápido." : "";
          return R(up.handle, why, tip, (k.combo || []).slice(0, 1));
        }
      }

      const reg = S.region && window.REGIONS.find((r) => r.id === S.region);
      if (S.who === "regalo" && S.felt.sick) return R("libros-las-aves-mas-hermosas-de-colombia", "puede disfrutar las aves desde casa: fotos en gran formato y QR con los cantos", "Tip: súmale la Guía de campo para identificar las aves de la ventana.", ["guia-de-campo-aves-de-colombia"]);
      if (S.who === "nino") return S.age && S.age < 7
        ? R("cartilla-colorear-mamiferos-colombia", "a esa edad lo que más engancha es colorear y reconocer animales", "Tip: con 2 o 3 regiones arman un “álbum” de aves.", ["cartilla-colorear-aves-caribe"])
        : R("binoculares-aurosports-10x25", "son livianos y de su tamaño, para buscar aves por su cuenta", "Tip: súmale la libreta para que anote lo que ve.", ["accesorios-libreta-notas-pajarear-campo", "cartilla-colorear-mamiferos-colombia"]);
      if (S.who === "regalo") {
        if (S.likes === "campo") return S.interest.includes("mamiferos") ? R("guia-ilustrada-de-los-mamiferos-de-colombia", "a quien sale al campo le sirve un libro que use, y es la primera guía de mamíferos del país", "Tip: es la que casi nadie tiene todavía.") : R("guia-de-campo-aves-de-colombia", "a quien sale al campo le sirve un libro que use, y es la guía que llevan los pajareros", "Tip: si ya tiene guía de aves, la de Mamíferos es perfecta.", ["guia-ilustrada-de-los-mamiferos-de-colombia"]);
        if (S.likes === "animales") return R("guia-ilustrada-de-los-mamiferos-de-colombia", "jaguares, osos de anteojos, delfines… las 553 especies del país", "Tip: va con tarjeta y sin precio 🎁");
        return R("libros-las-aves-mas-hermosas-de-colombia", "~1.000 fotos en gran formato: se exhibe en la sala y se hojea una y otra vez", "Tip: Mariposas Andinas es igual de impactante.", ["libros-mariposas-andinas-de-colombia"]);
      }
      if (S.who === "ciencia" || S.use === "estudio") return S.interest.includes("aves") ? R("guia-de-campo-aves-de-colombia", "trae taxonomía eBird/Clements actualizada y mapas de distribución", "Tip: la libreta agiliza los registros en salidas.", ["accesorios-libreta-notas-pajarear-campo"]) : R("guia-ilustrada-de-los-mamiferos-de-colombia", "trae las 553 especies con estado de conservación y mapas", "Tip: para monitoreo, se combina con cámara trampa.", ["guia-de-campo-aves-de-colombia"]);
      if (S.use === "casa") return R("libros-las-aves-mas-hermosas-de-colombia", "en casa lo que más luce es el gran formato: ~1.000 fotos y pasta dura", "Tip: trae QR con los cantos 🎶", ["libros-mariposas-andinas-de-colombia"]);
      if (S.use === "campo" && S.interest.includes("binos")) return S.level === "inicio"
        ? R("binoculares-megrezo-10-42", "10×42 es el aumento más usado y no necesitas gama alta para empezar", "Tip: traen soporte para fotografiar con el celular 📱", ["guia-de-campo-aves-de-colombia"])
        : R("binoculares-vortex-optics-triumph-hd-10-42", "óptica HD, impermeables y garantía Vortex de por vida", "Tip: para bosque cerrado, el 8×42 da más luz.", ["binoculares-vortex-diamondback-hd-8-42"]);
      if (S.use === "campo") {
        if (S.level === "inicio" && reg && S.where !== "pais") return R(reg.guide, `para empezar en ${reg.name}, la regional es liviana y trae solo las aves que vas a ver`, "Tip: empieza por las aves de tu barrio o un parque cercano.", ["accesorios-libreta-notas-pajarear-campo"]);
        if (S.level === "inicio") return R("guia-de-campo-aves-de-colombia", "te sirve en todo el país y trae consejos para aprender a identificar", "Tip: si aún no tienes binoculares, los Megrezo 10×42 son ideales para empezar.", ["binoculares-megrezo-10-42", "accesorios-libreta-notas-pajarear-campo"]);
        if (reg && S.where !== "pais") return R("guia-de-campo-aves-de-colombia", `es la referencia completa, y para ${reg.name} la regional va liviana en la mochila`, "Tip: la regional en la mochila, la nacional en el hotel.", [reg.guide]);
        return R("guia-de-campo-aves-de-colombia", "es la referencia completa: ~2.100 especies, mapas y taxonomía eBird", "Tip: si tus binoculares se quedan cortos, mira los Vortex Triumph HD.", ["binoculares-vortex-optics-triumph-hd-10-42"]);
      }
      return R("guia-de-campo-aves-de-colombia", "es nuestra referencia más querida", "");
    }
    /** Recomendación en 2 burbujas: [producto + precio + porqué] y [historia o tip + pregunta]. */
    function recommendMsg(intro, opt = {}) {
      const r = decide(); S.product = r.p.handle; S.recommended = r.p.handle;
      const g = gift(r.p);
      const sk = S.who === "regalo" ? (r.p.cat === "mesa" ? "gift_home" : /mamifer/.test(r.p.handle) && S.likes === "animales" ? "gift_animals" : "gift_field")
        : S.who === "nino" ? (S.age && S.age < 7 ? "kid_small" : "kid_big")
        : S.who === "ciencia" || S.use === "estudio" ? "science"
        : S.use === "casa" ? "home"
        : r.p.cat === "optica" ? (S.level === "inicio" ? "binos_start" : /vortex/.test(r.p.handle) ? "binos_pro" : null)
        : S.use === "campo" && r.p.cat === "guias" ? (window.REGIONS.some((x) => x.guide === r.p.handle) ? (S.level === "inicio" ? "region" : null) : r.p.handle === "guia-de-campo-aves-de-colombia" ? (S.level === "inicio" ? "start" : "pro") : null) : null;
      const tale = S.felt.sick || opt.noStory ? "" : story(sk);
      const lead = intro || (S.rel && S.who === "regalo" ? pick("rec_rel", [`Para ${S.rel} te recomiendo`, `Para ${S.rel} iría por`]) : pick("rec_intro", ["Te recomiendo", "Yo iría por", "La indicada es"]));
      const b1 = `${lead} ${T1(r.p)} · ${price(r.p)}${g ? " + obsequio 🎁" : ""}\n${r.why.replace(/^./, (c) => c.toUpperCase())}.`;
      S.lastQ = S.city ? "closing" : null;
      const q = S.city ? closeQ() : ask("city").q;
      const b2 = `${opt.noStory ? "" : tale || r.tip}${opt.noStory ? "" : "\n"}${q}`.trim();
      return [{ text: b1, products: [r.p, ...r.extra.slice(0, 1)] }, { text: b2, chips: S.city ? withFaq(close(r.p), r.p) : Q.city.chips }];
    }
    /** Respuesta directa corta + la siguiente pregunta (o la recomendación si ya hay datos). */
    function answerThenProbe(info, prods) {
      const pend = S.lastQ;
      if ((pend === "closing" || pend === "city") && S.product && byH[S.product] && S.recommended) { const p = byH[S.product]; return { text: `${info}\nY retomando: ${S.city ? low(closeQ()) : "¿a qué ciudad te la enviamos?"}`, products: prods, chips: S.city ? close(p) : Q.city.chips }; }
      if (ready() && !S.recommended) {
        const ms = recommendMsg(null, { noStory: true });
        // si el dato + la recomendación no caben en una burbuja, la recomendación ya nombra el producto: va sola
        if ((info + ms[0].text).length <= 230) ms[0].text = info + "\n" + ms[0].text;
        return ms;
      }
      const k = nextQ(); const a = ask(k);
      const p = (prods && prods[0]) || (S.product && byH[S.product]);
      // sin pregunta de descubrimiento pendiente: siempre cerrar con una pregunta que avance la venta
      const q2 = a ? a.q : S.city ? closeQ() : "¿A qué ciudad te la enviaríamos?";
      if (!a) S.lastQ = S.city ? "closing" : "city";
      return { text: info + "\n" + q2, products: prods, chips: withFaq(a ? a.chips.slice(0, 3) : S.city ? close() : Q.city.chips, p) };
    }
    function captureNudge(out) {
      if (S.phone || S.phoneAsked || channel !== "web" || S.turns < 4 || out.flat().length > 1 || out.flat().some((m) => /¿/.test(m.text))) return;
      S.phoneAsked = true;
      out.push({ text: `¿Te mando esto por WhatsApp con fotos y el link${nm()}? 📲`, chips: ["Te dejo mi número", "Sigamos aquí"] });
    }

    /** Saludo de apertura. Orgánico: bienvenida cordial completa. Pauta: breve y al grano. */
    function welcome(ctx = {}, t = "") {
      S.greeted = true;
      const ad = S.entry === "ad" || (ctx && ctx.paid);
      const hi = hello(t);
      const intro = channel === "whatsapp" ? `${hi}! 😊 Gracias por escribir a Ensifera Editores, soy Ensi 🐦` : `${hi}! 👋 Te damos la bienvenida a Ensifera Editores. Soy Ensi 🐦 y estoy aquí para resolver tus dudas.`;
      const help = "¿Cómo puedo ayudarte hoy?";
      if (ctx.product && byH[ctx.product]) {
        const p = byH[ctx.product]; S.product = p.handle;
        if (p.cat === "mesa") S.use = S.use || "casa"; if (p.cat === "ninos") S.who = "nino";
        S.lastQ = "who";
        if (ad) { const g = gift(p); return [{ text: `${hi}! 👋 Qué bueno que llegaste. ${T1(p)} está hoy en ${price(p)}${g ? " + obsequio 🎁" : ""}, con ${ship()}.\n¿Es para ti o para regalar?`, chips: ["Es para mí", "Es un regalo", "Lo quiero ya"] }]; }
        // orgánico: bienvenida abierta que invita a preguntar (sin interrogar todavía)
        S.lastQ = null;
        return [{ text: `${intro}\n${help}`, chips: ["¿Cuánto vale con envío?", "¿Cómo es por dentro?", "Ayúdame a elegir"] }];
      }
      if (ctx.persona) {
        const map = { campo: ["yo", "campo"], regalo: ["regalo", null], decorar: ["yo", "casa"], ninos: ["nino", null], ciencia: ["ciencia", "estudio"] }[ctx.persona] || [];
        S.who = map[0]; S.use = map[1] || S.use;
        const a = ask(nextQ());
        return [{ text: `${intro}\n${a ? a.q : ""}`, chips: a ? a.chips : [] }];
      }
      if (ctx === "binoculares") { S.who = "yo"; S.use = "campo"; S.interest.push("binos"); const a = ask("level"); return [{ text: `${hi}! 👋 Soy Ensi 🔭 Elegir binoculares es más fácil de lo que parece.\n${a.q}`, chips: a.chips }]; }
      const a = ask("who");
      if (ad) return [{ text: `${hi}! 👋 Qué bueno que llegaste. Te ayudo a encontrar el ideal 🐦\n¿Es para ti o para regalar?`, chips: a.chips }];
      S.lastQ = null;
      return [{ text: `${intro}\n${help}`, chips: ["Busco un regalo", "Envíos y pagos", "Ayúdame a elegir"] }];
    }

    function reply(raw) {
      let t = norm(raw); S.turns++; S.prevUser = S.lastUser; S.lastUser = t; S.fu = 0; // el cliente respondió: se reinicia el ciclo de seguimientos
      /* Mensajes mínimos ("sí", "ok", "👍", "dale"): se leen según lo último que preguntó Ensi */
      let tiny = t.replace(/[^a-z0-9ñ ]/g, "").trim();
      let YES = /^(si+|sip|claro|dale|ok+|okay|listo|de una|bueno|va|perfecto|me parece|vale|hagamosle|obvio|por supuesto|si por favor|si porfa|si senor|si senora|claro que si)$/.test(tiny) || /^[👍👌🙌✅🤝]+$/u.test(raw.trim());
      const NO = /^(no+|nop|nel|todavia no|aun no|ahora no|nada|no por ahora)$/.test(tiny);
      // el "sí" responde a la pregunta de cierre: se ejecuta la acción (y ya no se trata como "sí" ambiguo)
      if (YES && S.lastQ === "closing" && S.product) { t = channel === "web" ? "agregala al carrito" : "enviame el link de pago"; YES = false; }
      if (YES && S.lastQ === "combo") { t = "si"; YES = false; }
      if (YES && S.lastQ === "upsell") { t = "sumalo"; YES = false; }
      tiny = t.replace(/[^a-z0-9ñ ]/g, "").trim();
      const prevCity = S.city;
      const out = [];
      const nameM = raw.match(/(?:me llamo|mi nombre es|soy)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)/i);
      if (nameM && !/^(de|del|el|la|un|una|biologo|biologa|biólogo|bióloga|estudiante|docente|profesor|profesora|nuevo|nueva|guia|guía|principiante|profesional|experto|experta|aficionado|aficionada|pajarero|pajarera|amante|fan|mama|mamá|papa|papá|abuelo|abuela)$/i.test(nameM[1])) S.name = nameM[1][0].toUpperCase() + nameM[1].slice(1).toLowerCase();
      const phoneM = raw.replace(/[\s-]/g, "").match(/(?:\+?57)?(3\d{9})/);
      if (phoneM) {
        S.phone = "+57" + phoneM[1];
        window.ENS_TRACK && window.ENS_TRACK.upsertLead({ phone: S.phone, name: S.name || undefined, stage: "conversando", via: channel === "web" ? "Chat web (Ensi)" : "WhatsApp" });
        window.ENS_TRACK && window.ENS_TRACK.ev("lead", { step: "bot_phone" });
        out.push({ text: `¡Listo${nm()}! Te escribo al ${S.phone} con el resumen 💚`, chips: ["Ir a pagar", "Tengo otra pregunta"] });
        return out;
      }
      const prevQ = S.lastQ;
      const city = findCity(t); if (city) S.city = city.c;
      const budget = parseBudget(t); if (budget) S.budget = budget;
      let prods = findProducts(t);
      // si ya eligió producto y solo nombra un destino ("viajo a Santa Marta"), no cambiamos su elección: la regional se ofrece como complemento
      if (prods[0] && S.recommended && prods[0].cat === "guias" && window.REGIONS.some((r) => r.guide === prods[0].handle) && !/guia (de|regional|del)|regional/.test(t)) prods = [];
      if (prods[0]) { S.product = prods[0].handle; S.userProduct = prods[0].handle; prods.forEach((p) => S.interest.push(p.cat === "guias" && /mamifer/.test(p.handle) ? "mamiferos" : p.cat)); }
      // la ciudad de ENVÍO no es la región donde pajarea: solo contamos región si no es respuesta a "¿a qué ciudad?"
      const region = findRegion(city ? t.replace(city.n, " ") : t); if (region) { S.region = region.id; S.where = S.where || "region"; }
      const snap = JSON.stringify([S.who, S.use, S.level, S.where, S.likes, S.age, S.region, [...new Set(S.interest)].join()]);
      readSlots(t, raw);
      if (S.catPref === "guias") { if (S.who === "regalo") S.likes = S.likes || "campo"; else if (S.who === "yo") S.use = S.use || "campo"; }
      if (S.catPref === "mesa") { if (S.who === "regalo") S.likes = S.likes || "casa"; else if (S.who === "yo") S.use = S.use || "casa"; }
      const changed = snap !== JSON.stringify([S.who, S.use, S.level, S.where, S.likes, S.age, S.region, [...new Set(S.interest)].join()]);
      const emp = feel(t); if (emp) S._emp = emp;
      S._cityNew = city && city.c !== prevCity ? city.c : null; // ciudad mencionada por primera vez: se reconoce siempre
      if (!S.product && S.adProduct && byH[S.adProduct]) S.product = S.adProduct;
      let cur = S.product && byH[S.product];
      if (!cur && /(comprar|adquirir|quiero|pedir|llevar(me)?) (la |una )?guia\b(?! de mamifer)/.test(t)) { S.product = "guia-de-campo-aves-de-colombia"; S.userProduct = S.product; cur = byH[S.product]; }

      /* 0. visitantes que escriben en inglés (vistos en la bandeja real) */
      const EN = /\b(hello|hi there|thank you|thanks|i want|i would like|price|how much|book|guide|shipping|buy|english)\b/.test(t) && !/\b(hola|gracias|quiero|precio|libro|guia|envio)\b/.test(t);
      if (!EN && S.lang === "en" && /\b(hola|gracias|quiero|precio|libro|guia|envio|para|que|es|de|si|no|cuanto|ciudad|eres|un|una|el|la|los|las|con|por|como|donde|cual|tienen|hay|mi|tu|soy|muy|caro|vale|regalo)\b/.test(t)) S.lang = null;
      if (EN) {
        const f = byH["guia-field-guide-to-the-birds-of-colombia"]; S.product = f.handle; S.lang = "en";
        if (/thank/.test(t) && S.turns > 1) { out.push({ text: `You're welcome! 🐦 Anything else I can help you with?`, chips: ["Shipping", "Talk to an advisor"] }); return out; }
        out.push({ text: `Hi! I'm Ensi from Ensifera 🐦 We have the **Field Guide to the Birds of Colombia** in English: ${fmt(f.price)}.\nBirding trip or a gift?`, products: [f], chips: ["Birding trip", "It's a gift", "Talk to an advisor"] });
        return out;
      }
      if (S.lang === "en" && /(birding trip|gift|trip|soon|next week|month)/.test(t)) {
        const f = byH["guia-field-guide-to-the-birds-of-colombia"];
        out.push({ text: /gift/.test(t) ? `Lovely! 🎁 It ships with a gift card and no price. Where should we send it?` : `Great! 🐦 Where should we ship it? You can also pick it up in Cali or Bogotá.`, products: [f], chips: ["Bogotá", "Cali", "Other city"] });
        return out;
      }
      if (S.lang === "en") {
        const f = byH["guia-field-guide-to-the-birds-of-colombia"];
        if (/advisor|agent|human|person|someone/.test(t)) { S.handoff = true; out.push({ text: `Of course! I'll pass you to an advisor with a summary, so you don't repeat anything 💚`, cta: "wa" }); return out; }
        if (city) { S.lastQ = "closing"; out.push({ text: `Perfect! It ships to ${cityN()} in ${isMain(S.city) ? "1–3" : "3–6"} business days 🚚 Shall I send you the payment link?`, chips: ["Payment link", "Talk to an advisor"] }); return out; }
        if (/payment|pay|link|card|buy/.test(t)) { out.push({ text: `Here you go 👉 ensifera.co/checkout/${f.handle}\nYou can pay by card or PSE 🔒 Anything else I can help with?`, chips: ["Thanks", "Talk to an advisor"] }); return out; }
        if (/shipping|deliver|ship/.test(t)) { out.push({ text: `We ship all over Colombia, free to main cities 🚚 Which city should we send it to?`, chips: ["Bogotá", "Cali", "Other city"] }); return out; }
        if (/other city/.test(t)) { out.push({ text: `Sure! Just type the city and I'll confirm the delivery time 🙂`, chips: ["Bogotá", "Medellín"] }); return out; }
        if (!/[áéíóúñ¿¡]/.test(raw) && !/\b(hola|gracias|quiero|precio|libro|guia|para|que|es|si|no)\b/.test(t)) { out.push({ text: `Happy to help! 🐦 Would you like me to connect you with an English-speaking advisor?`, chips: ["Talk to an advisor", "Payment link"] }); return out; }
      }
      /* 1. relevos y casos sensibles */
      if (I.complaint.test(t)) { S.handoff = true; out.push({ text: `Uy, lo siento mucho${nm()} 🙏 Te paso con el equipo con prioridad. ¿Me das tu número de pedido?`, cta: "wa" }); return out; }
      if (I.human.test(t) && !/link/.test(t) && !/(tienen|cual es|hay|numero de|su) (whatsapp|wasap|wpp)|whatsapp\?/.test(t)) { S.handoff = true; out.push({ text: `¡Claro${nm()}! Te paso con un asesor y le dejo el resumen, para que no repitas nada 💚`, cta: "wa" }); return out; }
      if (I.wholesale.test(t) && !/(es|son) una libreria/.test(t)) { out.push({ text: `¡Sí, trabajamos con colegios, universidades y librerías! 🙌 Hay condiciones por cantidad. ¿Cuántas unidades y de qué títulos?`, cta: "wa", chips: ["1 a 3", "4 a 10", "Más de 10"] }); S.lastQ = "units"; return out; }
      if (I.tours.test(t)) { out.push({ text: `Las salidas las organiza Ensifera Nature en Cali (4,9★). Te conecto con el equipo 🙌 ¿Ya tienes guía para el tour?`, cta: "wa", chips: ["Aún no", "Sí, ya tengo"] }); S.lastQ = "hasGuide"; return out; }

      /* 1b. honestidad: Ensi es un asistente virtual (cálido, pero nunca se hace pasar por humano) */
      if (/\b(eres|es|sos) (un |una )?(bot|robot|maquina|ia|inteligencia artificial|persona|humano|humana|real)\b|con quien hablo|quien eres|quien me atiende|hablo con (una persona|alguien|un humano)/.test(t)) {
        out.push({ text: `Soy Ensi, el asistente virtual de Ensifera 🐦 Te respondo al instante y, si prefieres, te paso con un asesor del equipo.\n¿En qué te ayudo?`, chips: ["Sigamos contigo", "Hablar con un asesor"] });
        S.lastQ = null; return out;
      }
      const gA = () => ask(nextQ() || (S.recommended ? "city" : "who"));
      if (prevQ === "kind" || /^(guias de campo|libros de fotografia|libros de mesa)$/.test(tiny)) {
        const kind = /guia|campo/.test(tiny) ? "guias" : /fotograf|mesa|libros? (bonito|de regalo|grande)|fotos/.test(tiny) ? "mesa" : /binocular|optica|prismatic/.test(tiny) ? "optica" : /nino|nina|cartilla|colorear|peque|infantil|hijo|hija/.test(tiny) ? "ninos" : null;
        if (kind) {
          S.catPref = kind;
          if (kind === "guias") { const a = ask("who"); out.push({ text: `¡Buena elección! 🐦 Nuestras guías te ayudan a identificar cada ave que ves, con ilustraciones y mapas.\n${a.q}`, chips: a.chips.slice(0, 2).concat(["Para estudiar/enseñar"]) }); return out; }
          if (kind === "mesa") { const a = ask("who"); out.push({ text: `¡Qué lindo! 📚 Son libros de gran formato y pasta dura, para disfrutar en casa o regalar.\n${a.q}`, chips: a.chips.slice(0, 2) }); return out; }
          if (kind === "optica") { S.who = S.who || "yo"; S.use = "campo"; S.interest.push("binos"); const a = ask("level"); out.push({ text: `¡Genial! 🔭 Unos buenos binoculares cambian por completo la experiencia de ver aves.\n${a.q}`, chips: a.chips }); return out; }
          if (kind === "ninos") { S.who = "nino"; S.kidsHome = true; const a = ask("age"); out.push({ text: `¡Qué bonito! 🖍️ Tenemos cartillas para colorear y binoculares a su medida.\n${a.q}`, chips: a.chips }); return out; }
        }
      }
      /* 1b2. quien NO conoce la marca: responder lo que pregunta y validar su necesidad con una pregunta */
      const resume = () => { if (prevQ === "closing" && S.product && byH[S.product]) return { q: `Y retomando: ${low(closeQ())}`, chips: close(byH[S.product]) }; if (prevQ && Q[prevQ] && prevQ !== "who") { const a = ask(prevQ); return { q: `Y retomando: ${low(a.q)}`, chips: a.chips }; } return null; };
      const need = () => resume() || (S.who ? gA() : { q: "¿Te gustan las aves o buscas algo especial?", chips: ["Me gustan las aves", "Busco un regalo", "Solo estoy mirando"] });
      const about = (txt, a, extra = {}) => { const def = !a; a = a || need(); if (def && !S.who && !/retomando/.test(a.q)) S.lastQ = "intro"; if ((txt + a.q).length > 220) { out.push({ text: txt, ...extra }); out.push({ text: a.q, chips: a.chips }); } else out.push({ text: `${txt}\n${a.q}`, chips: a.chips, ...extra }); return out; };
      /* 1b3. INTERRUPCIONES Y OBJECIONES a mitad del flujo (universo planeado desde las auditorías de
         asesores en Meta Business Suite + reportes de Mercately). Regla: responder lo que preguntó, con
         la personalidad de Ensi, y RETOMAR donde íbamos ("Y retomando: …"). Ver docs/ENSI_OBJECIONES.md */
      const curP = S.product && byH[S.product];
      const shown = new Set(S.shown || []);
      const purpose = { guias: "identificar las aves en campo", mesa: "disfrutar las fotos en casa o regalar", optica: "ver las aves de cerca", ninos: "que los niños aprendan coloreando", accesorios: "anotar lo que ves en cada salida" };
      // A1 · "¿qué otra opción tienes aparte de estos?" → alternativas reales, sin repetir lo ya mostrado
      if (/(otra opcion|otras opciones|aparte de (este|esta|estos|estas|eso)|ademas de (este|esta|estos|estas)|que mas (me )?(tienes|tienen|hay|recomiendas)|alguna alternativa|otra alternativa|algo diferente|algo distinto|otro parecido|otros libros|otra cosa|mas opciones|que otro|que otra)/.test(t) && !prods[0]) {
        const base = curP || byH["guia-de-campo-aves-de-colombia"];
        const combo = ((KB[base.handle] || {}).combo || []).map((h) => byH[h]).filter(Boolean);
        const same = CAT.filter((p) => p.cat === base.cat && !/panama|costa-rica/.test(p.handle));
        const books = ["guias", "mesa"], sameKind = (p) => (base.cat === "optica" ? p.cat === "optica" : base.cat === "ninos" ? ["ninos", "accesorios"].includes(p.cat) : books.includes(p.cat));
        const pool = [...combo, ...same, ...CAT.filter((p) => books.includes(p.cat) && !/panama|costa-rica/.test(p.handle))].filter((p, i, arr) => p && arr.indexOf(p) === i && sameKind(p) && !shown.has(p.handle) && p.handle !== base.handle && !(S.budget && p.price > S.budget * 1.15));
        const [a1, a2] = pool;
        if (a1) {
          S.lastQ = "alt";
          out.push(...two(`¡Claro! Aparte de esos, te pueden gustar ${T1(a1)} · ${fmt(a1.price)}${a2 ? ` y ${T1(a2)} · ${fmt(a2.price)}` : ""} 🙌`, `¿Buscas algo más económico, de otro tema o para otra persona?`, { products: [a1, a2].filter(Boolean), chips: ["Más económico", "Otro tema", "Para otra persona"] }));
          return out;
        }
      }
      if (S.lastQ === "alt" || prevQ === "alt") {
        if (/^otro tema$/.test(tiny)) { S.lastQ = null; out.push({ text: `Tenemos aves 🐦, mamíferos 🐆, mariposas 🦋 y cartillas para niños 🖍️ ¿Cuál te llama más?`, chips: ["Mamíferos", "Mariposas", "Para niños"] }); return out; }
        if (/^para otra persona$/.test(tiny)) { S.who = "regalo"; S.likes = null; S.recommended = null; S.rel = null; const a = ask("likes"); out.push({ text: `¡Claro, buscamos algo para esa persona! 🎁 ${a.q}`, chips: a.chips }); return out; }
      }
      // A2 · "¿cuál es la diferencia entre X y Y?" con dos productos nombrados
      if (prods[1] && prods[0].handle !== prods[1].handle && /(diferencia|cual es mejor|comparar|vs|versus|cual me conviene|cual elijo|o la|o el)/.test(t)) {
        const [x, y] = prods; S.lastQ = "use";
        const pp = (z) => (z.cat === "guias" ? `identificar ${/mamifer/.test(z.handle) ? "mamíferos" : "aves"} en campo` : purpose[z.cat] || "disfrutar la naturaleza");
        out.push({ text: `${T1(x)} es para ${pp(x)}; ${T1(y)}, para ${pp(y)} 🙌\n¿La quieres más para salir a campo o para la casa?`, products: [x, y], chips: ["Para salir a campo", "Para la casa", "Es un regalo"] });
        return out;
      }
      const OBJ = [
        // B · precio y forma de pago
        [/(lo vi|lo encontre|esta|estaba) mas barato|en otro lado (esta|lo venden) mas|mercado ?libre (esta|lo tiene) mas|mas barato en/, () => `Te entiendo 🙂 Comprando directo con la editorial tienes la edición original, el obsequio y el envío incluido. Si viste otro precio, cuéntame dónde y lo reviso con el equipo.`],
        [/(descuento|rebaja|precio especial).*(si llevo|por llevar|llevando) (2|dos|varios|mas)|(2|dos) (libros|guias).*descuento/, () => `¡Sí! 🙌 Llevando 2 productos tienes −${P.comboDiscount * 100}% en el segundo.`],
        [/(espero|esperar|esperare) (al |el |la )?(black friday|cyber|promo|promocion|navidad|prima|quincena|descuento)/, () => `¡Te cuento! La promoción ya está activa 🎉 y puedes separarla hoy y pagar contra entrega o a cuotas, sin esperar.`],
        [/(no tengo|sin) (tarjeta|tarjeta de credito)|no uso tarjeta/, () => `¡No hay problema! 😊 Puedes pagar con PSE, Nequi, transferencia o en efectivo contra entrega.`],
        [/(pagar|pago) (la mitad|por partes|en partes|un abono|abonando)|separar con (un )?abono/, () => `¡Claro! Con Addi pagas a cuotas y la aprobación es en minutos 💳`],
        [/(pantallazo|comprobante|soporte de pago|captura del pago)/, () => `¡No hace falta pantallazo! ✅ Con el link de pago la compra se confirma sola y te llega el correo de confirmación.`],
        [/(miedo|no confio|desconfio|me da desconfianza|inseguro) (de |en )?(pagar|pago|comprar) (en linea|por internet|online)|no me gusta pagar (en linea|por internet)/, () => `Te entiendo 💚 Por eso en ciudades principales puedes pagar contra entrega: pagas cuando el libro está en tus manos.`],
        // C · producto
        [/(hay|tienen|queda|quedan|tienen en) (stock|existencias|disponible|disponibles|unidades)|esta agotad|se agoto/, () => `¡Sí, hay disponibles! ✅ Despachamos en 24 horas hábiles.`],
        [/(firmad|firmar|firma|autografiad|autografo|dedicatoria|dedicad)/, () => `Te podemos incluir una tarjeta con tu dedicatoria 💌 La firma del autor no te la puedo garantizar, pero si quieres le pregunto al equipo.`],
        [/(sirve|funciona|aplica) (para|en) (ecuador|peru|venezuela|panama|costa rica|centroamerica|sudamerica)/, () => `La Guía de campo es de Colombia, pero muchas especies se comparten con los países vecinos 🐦 Y para Panamá y Costa Rica tenemos guías propias.`],
        [/(es muy|esta muy|son muy) (pesad|grande|grues)|(cuanto pesa|pesa mucho)/, () => `Es formato de mano, pensado para la mochila 🎒 Y si quieres lo más liviano, las guías regionales pesan bastante menos.`],
        [/ya tengo (una|la|un) (guia|libro)|ya tengo la (de|del) /, () => { S.ownsGuide = true; return `¡Qué bien, ya vas adelantado! 🙌 Entonces te sirve algo que la complemente: la guía regional de tu zona, la de Mamíferos o la libreta de campo.`; }],
        // D · envío
        [/(llega|llegan|envian|mandan|hacen envios?) (a|hasta) (mi|una) (vereda|pueblo|municipio|finca|corregimiento)|zona rural/, () => `¡Sí! Enviamos a todo el país, también a municipios y veredas 🚚 Solo dime el nombre y te confirmo el tiempo.`],
        [/(lo necesito|llega|llegaria|para) (manana|pasado manana|hoy mismo|este fin de semana|el sabado|el viernes)/, () => `${S.felt.rush ? "" : "¡Te ayudo a que llegue a tiempo! ⏱️ "}A ciudades principales llega en ${P.etaMain}; y en Cali o Bogotá puedes recogerlo en 2 horas.`],
        [/(enviar|mandar|que llegue) (a|para) (otra persona|otra direccion|otra ciudad|mi mama|mi papa|un amigo|una amiga)|enviarlo directo a/, () => `¡Claro! Lo enviamos directo a esa persona, con tarjeta y sin precio si es regalo 🎁`],
        [/envio (es |esta |sale )?(muy |tan |super )?caro|cobran (mucho|el envio)|el envio cuesta mucho|caro el envio/, () => `Te entiendo 🙂 A ciudades principales el envío es gratis; a otros municipios cuesta ${fmt(P.otherCityFee)} por la transportadora. También puedes recogerlo gratis en Cali o Bogotá.`],
        // E · decisión
        [/(consultar|preguntar|hablar|decidir|comentar)(lo|la)? (con|a) (mi |la |el )?(esposo|esposa|pareja|novio|novia|familia|mama|papa|socio|jefe)/, () => `¡Claro, es una decisión en equipo! 💚 Si quieres te dejo un resumen cortito para que se lo compartas: ${curP ? `${curP.title.replace(/\s*[+–-].*$/, "")}, ${fmt(curP.price)}${gift(curP) ? " con obsequio" : ""} y envío gratis.` : "lo que hemos visto, con precio y envío."}`],
        [/(mejor no|ya no (lo|la) quiero|cancela|cancelar|me arrepenti|no voy a comprar)/, () => { S.lastQ = "why_not"; return `¡Sin problema! 😊 ¿Puedo preguntarte qué te hizo cambiar de opinión? Así mejoramos.`; }, true],
        // F · servicio (fricciones reales de la bandeja)
        [/(por que|porque) no (me )?(respondieron|contestaron|responden|contestan)|nadie (me )?(responde|contesta)|me dejaron en visto|llevo (horas|dias) esperando/, () => `Tienes toda la razón y lo siento mucho 🙏 Aquí te respondo al instante, sin esperas.`],
        [/(ya me (escribieron|mandaron|enviaron) (eso|lo mismo|dos veces))|me (llegan|mandan) muchos mensajes|dejen de escribir/, () => `¡Perdón por la insistencia! 🙏 No te volveremos a enviar lo mismo. Si te sirve, aquí sigo para lo que necesites.`],
        [/(atienden|abren|trabajan) (los )?(domingo|sabado|fines de semana|festivos|feriados)/, () => `La tienda abre ${B.hours} 🕗 Y yo te respondo aquí a cualquier hora 😊`],
        [/(puedo|se puede) (ver|revisar|mirar)(lo|la)? (antes|en persona|en la tienda)/, () => `¡Claro! Puedes verlo en la tienda de Cali (San Antonio) o Bogotá (Hacienda Santa Bárbara) 📍 O te muestro fotos por dentro aquí mismo.`],
      ];
      for (const [re, say, own2] of OBJ) {
        if (re.test(t)) {
          const txt = say();
          if (own2) { out.push({ text: txt, chips: ["El precio", "Ya no lo necesito", "Lo compro después"] }); return out; }
          return about(txt);
        }
      }
      if (prevQ === "why_not") { S.lastQ = null; out.push({ text: `¡Gracias por contarme! 💚 Lo tengo en cuenta. Si en algún momento lo retomas, aquí estoy.`, chips: ["Tengo otra pregunta"] }); return out; }
      if (/^al exterior$/.test(tiny)) { S.handoff = true; out.push({ text: `¡Listo! Te paso con un asesor para cotizar el envío al exterior y le dejo el resumen 💚`, cta: "wa" }); return out; }
      if (/^en colombia$/.test(tiny)) { S.lastQ = "city"; out.push({ text: `¡Perfecto! 🇨🇴 ¿A qué ciudad sería?`, chips: Q.city.chips }); return out; }
      if (/(que es (esta|esto|la) (web|pagina|tienda|sitio|app)|que es esto|que es ensifera|quienes son|quien es ensifera|ustedes que (hacen|son|venden)|a que se dedican|que hacen ustedes|que es lo que venden|que venden|de que se trata|que son ustedes)/.test(t))
        return about(`¡Con gusto te cuento! Somos **Ensifera Editores**, editorial colombiana de naturaleza: la Guía de campo de las Aves (+35.000 vendidas), libros de fotografía y cartillas 📚`);
      if (/(me (llego|salio|aparecio) (un|el|su) (anuncio|publicidad)|por que me (sale|aparece|salio) esto|vi (su|un) (anuncio|publicidad))/.test(t))
        return about(`¡Qué bueno que llegaste! Te apareció porque mostramos nuestros libros a quienes aman la naturaleza: somos **Ensifera Editores** 🐦`);
      if (/(como funciona|como compro|como es el proceso|como se compra|como hago para comprar)/.test(t)) return about(`¡Es fácil! Eliges tu libro, pagas en línea o contra entrega y te llega en 1 a 3 días 🚚 Yo te ayudo a elegir.`);
      if (/^(el |un )?libro$|^(info|informacion|mas info|mas informacion|detalles)( por favor| porfa| porfavor)?$/.test(tiny) && S.product && byH[S.product]) { const p = byH[S.product]; const g = gift(p); out.push(answerThenProbe(`${T1(p)}: ${short(p)}. Está en ${fmt(p.price)}${g ? " + obsequio 🎁" : ""}.`, [p])); return out; }
      if (/(es la tienda de|son la tienda de|esto es ensifera|es ensifera\b|son ensifera)/.test(t)) return about(`¡Sí! 🐦 Somos Ensifera Editores: guías y libros de aves de Colombia, con tiendas en Cali y Bogotá.`);
      if (/garantia|devolucion|devoluciones|cambios?\b.*(libro|producto|defecto)|si llega (dañado|danado|malo|roto)/.test(t)) return about(`Sí ✅ Si tu pedido llega con cualquier defecto, lo cambiamos sin costo. Y los binoculares Vortex tienen garantía de por vida.`);
      if (/(tienen|hay|manejan|algun|dan) (descuento|descuentos|promocion|promociones|ofertas?)|descuentos\?|hay promo/.test(t)) return about(`¡Sí! 🙌 La Guía de campo está en promoción (${fmt(byH["guia-de-campo-aves-de-colombia"].price)}, antes ${fmt(byH["guia-de-campo-aves-de-colombia"].compare || 219800)}) y llevando 2 productos tienes −${P.comboDiscount * 100}% en el segundo.`);
      if (/(hay|tienen|algo|alguno|opciones) (mas )?(barat|economic)|(mas barat|mas economic)/.test(t)) {
        S.priceSensitive = true;
        const base = S.product && byH[S.product];
        const cheaper = base && CAT.filter((p) => p.price < base.price * 0.8 && (base.cat === "optica" ? p.cat === "optica" : ["guias", "mesa"].includes(p.cat)) && !/panama|costa-rica/.test(p.handle)).sort((a, b) => (b.cat === base.cat) - (a.cat === base.cat) || b.price - a.price)[0];
        if (cheaper) { S.product = cheaper.handle; S.userProduct = cheaper.handle; S.recommended = cheaper.handle; S.lastQ = S.city ? "closing" : "city"; return about(`¡Claro! 🙌 Una opción más liviana en precio es ${T1(cheaper)} · ${fmt(cheaper.price)}: ${short(cheaper)}.`, S.city ? { q: closeQ(), chips: close(cheaper) } : { q: "¿A qué ciudad te la enviamos?", chips: Q.city.chips }, { products: [cheaper] }); }
      }
      if (/(hay|tienen|algo|alguno|opciones) (mas )?(barat|economic)|(mas barat|mas economic)/.test(t)) return about(`¡Claro! Hay opciones desde ${fmt(24800)} (cartillas y libreta de campo) y guías regionales desde ${fmt(69800)} 🙌`, S.who ? gA() : ask("who"));
      if (/(aceptan|reciben|puedo pagar (con|en)|se puede pagar con|pagan con) (nequi|daviplata|efectivo|tarjeta|pse|cuotas|addi|transferencia|bancolombia|llave)|^(nequi|efectivo|cuotas)\?/.test(t) || /puedo pagar a cuotas/.test(t)) {
        const m = (t.match(/nequi|daviplata|efectivo|tarjeta|pse|cuotas|addi|transferencia|bancolombia|llave/) || [""])[0];
        const ans = m === "efectivo" ? "Sí, en ciudades principales puedes pagar en efectivo contra entrega 💵" : m === "daviplata" ? "Daviplata no lo tenemos aún, pero puedes pagar con Nequi, PSE, tarjeta o contra entrega 💳" : m === "cuotas" || m === "addi" ? "¡Sí! Con Addi pagas a cuotas y la aprobación es en minutos 💳" : `¡Sí, aceptamos ${m === "pse" ? "PSE" : m === "llave" ? "Llave" : m.charAt(0).toUpperCase() + m.slice(1)}! ✅ El pago es seguro y en minutos.`;
        return about(ans, S.product && S.recommended ? { q: S.city ? closeQ() : "¿A qué ciudad te lo enviamos?", chips: S.city ? close(byH[S.product]) : Q.city.chips } : undefined);
      }
      if (/(tienen|cual es|hay|numero de|su) (whatsapp|wasap|wpp)|whatsapp\?/.test(t)) { out.push({ text: `¡Sí! También te atendemos por WhatsApp 📲 ¿Quieres que un asesor te escriba por allá o seguimos aquí?`, chips: ["Por WhatsApp", "Sigamos aquí"] }); return out; }
      if (/(que|cual) (incluye|trae|es|viene con) (el|de) (obsequio|regalo)|que obsequio|cual es el obsequio|que regalo (trae|incluye|viene)/.test(t)) return about(`La Guía de campo y la de Mamíferos vienen con forro protector, postal y una cartilla para colorear de obsequio 🎁`);
      if (/(algo|libros?|que tienen|tienen) para (ninos|ninas|mi hijo|mi hija|chicos|peques|bebes)/.test(t)) { S.who = "nino"; S.kidsHome = true; return about(`¡Sí! 🖍️ Tenemos cartillas para colorear desde ${fmt(24800)} y binoculares a su medida.`, ask("age")); }
      if (/^(venden|tienen|manejan) binoculares/.test(t)) { S.who = S.who || "yo"; S.use = "campo"; S.interest.push("binos"); const mn = Math.min(...CAT.filter((p) => p.cat === "optica" && /binocular/.test(p.handle)).map((p) => p.price)); return about(`¡Sí! 🔭 Tenemos binoculares desde ${fmt(mn)} hasta Vortex HD con garantía de por vida.`, ask("level")); }
      {
        // características del producto: mapas, especies, ilustraciones, fotos, páginas
        const feat = t.match(/(mapas?|especies|ilustraciones|dibujos|fotos|fotografias|paginas|cantos|qr)/);
        if (feat && /(trae|tiene|incluye|cuantas|cuantos|viene con|hay)/.test(t)) {
          const p = (S.product && byH[S.product]) || prods[0] || byH["guia-de-campo-aves-de-colombia"];
          const key = { mapa: "mapa", mapas: "mapa", especies: "especies", ilustraciones: "ilustraciones", dibujos: "ilustraciones", fotos: "fotograf", fotografias: "fotograf", paginas: "páginas", cantos: "cantos", qr: "QR" }[feat[1]];
          const b = ((KB[p.handle] || {}).bullets || []).find((x) => x.toLowerCase().includes(key.toLowerCase()));
          if (b) { S.product = p.handle; S.userProduct = p.handle; return about(`Sí ✅ ${T1(p)}: ${b.charAt(0).toLowerCase() + b.slice(1)}.`, resume() || (S.who ? gA() : ask("who")), { products: [p] }); }
          const g2 = byH["guia-de-campo-aves-de-colombia"], b2 = ((KB[g2.handle] || {}).bullets || []).find((x) => x.toLowerCase().includes(key.toLowerCase()));
          if (b2 && p.handle !== g2.handle) return about(`${T1(p)} es de fotografía, así que no trae ${feat[1]}; la que sí los trae es la ${T1(g2)}: ${b2.charAt(0).toLowerCase() + b2.slice(1)} 🔎`, resume() || (S.who ? gA() : ask("who")), { products: [g2] });
        }
      }
      if (/(son de colombia|de donde son|son colombianos|de que pais)/.test(t))
        return about(`¡Sí, 100% colombianos! 🇨🇴 Nacimos en Cali y tenemos tiendas en Cali y Bogotá, con envíos a todo el país.`);
      if (/(cuanto tiempo llevan|desde cuando (existen|estan)|hace cuanto|son nuevos)/.test(t))
        return about(`Llevamos años publicando sobre la naturaleza colombiana 🙌 La Guía de campo ya supera los 35.000 ejemplares y tenemos 4,9★ en Google.`);
      if (/(es una libreria|son una libreria|son editorial|es una editorial)/.test(t))
        return about(`Somos editorial y tienda: publicamos nuestros propios libros y guías de naturaleza y los vendemos directo 📚`);
      if (/(amazon|mercado ?libre|falabella|en otras tiendas|en librerias|panamericana)/.test(t))
        return about(`Comprando directo aquí te llega con obsequio y envío gratis a ciudades principales 🎁 También estamos en nuestras tiendas de Cali y Bogotá.`);
      if (/(descuento|precio especial).*(estudiante|universitari)|(estudiante|universitari).*(descuento|precio)/.test(t))
        return about(`¡Buena pregunta! 🙌 La Guía de campo ya está en promoción y puedes pagar a cuotas; para grupos de estudiantes hay condiciones por cantidad.`, { q: "¿Es para ti o para un grupo?", chips: ["Es para mí", "Para un grupo", "Hablar con un asesor"] });
      if (/(instagram|facebook|redes sociales|tiktok|tienen redes)/.test(t))
        return about(`¡Sí! Nos encuentras como **@ensiferaeditores** 📸 Ahí compartimos aves, novedades y promociones.`);
      if (/(miles mcmullan|quien es mcmullan|quien hizo la guia|autor de la guia|quien es el autor)/.test(t)) { S.who = S.who || "yo"; S.use = S.use || "campo"; return about(`Miles McMullan es el autor e ilustrador de la Guía de campo de las Aves de Colombia, la que llevan los pajareros del país 🐦`, ask("level")); }
      if (/(que es pajarear|que es el pajareo|que es avistamiento|que es aviturismo|que es birding)/.test(t)) { S.who = S.who || "yo"; S.use = S.use || "campo"; return about(`Es salir a observar e identificar aves en su entorno 🐦 Y Colombia es el país con más especies del mundo, ¡así que es un plan buenísimo!`, { q: "¿Te gustaría empezar o ya has salido alguna vez?", chips: ["Quiero empezar", "Ya pajareo", "Es para un regalo"] }); }
      if (/(para que sirve (una|la) guia|que es una guia de campo|como se usa (una|la) guia)/.test(t)) { S.who = S.who || "yo"; S.use = S.use || "campo"; return about(`Para identificar las aves que ves: cada especie trae ilustración, mapa y datos para distinguirla de las parecidas 🔎`, ask("level")); }
      if (/(que es una cartilla|que son las cartillas|cartilla de que)/.test(t)) { S.who = "nino"; return about(`Es un libro para colorear con las aves o animales de una región, ideal para niños desde los 3 o 4 años 🖍️`, ask("age")); }
      if (/^(me puedes ayudar|me ayudas|necesito ayuda|ayuda|tengo una duda|tengo una pregunta|quiero saber algo|quisiera saber algo|una consulta|una pregunta|quiero preguntar algo)$/.test(tiny)) { out.push({ text: `¡Claro que sí! 😊 Aquí estoy. ¿Cuál es tu duda?`, chips: ["Precios y envíos", "Busco un regalo", "Ayúdame a elegir"] }); return out; }
      if (/(envios? internacional|al exterior|fuera de colombia|a estados unidos|a españa|a mexico|a otro pais)/.test(t))
        return about(`Por ahora enviamos dentro de Colombia 🇨🇴 Para el exterior te ayuda un asesor a cotizarlo.`, { q: "¿Lo enviarías a alguien en Colombia o al exterior?", chips: ["En Colombia", "Al exterior", "Hablar con un asesor"] });
      if (/(libros? de|guias? de|tienen algo de) (plantas|flores|arboles|peces|reptiles|serpientes|insectos|ranas|anfibios|hongos|orquideas|cocina|historia)/.test(t))
        return about(`De ese tema no tenemos libro por ahora 🙈 Lo nuestro son aves, mamíferos y mariposas de Colombia.`, { q: "¿Te interesa alguno de esos?", chips: ["Aves", "Mamíferos", "Mariposas"] });
      if (/(esta en (espanol|ingles)|en que idioma|viene en (espanol|ingles)|idioma)/.test(t)) {
        const a = need(); out.push({ text: `Está en español, con los nombres también en inglés y científico 🙌 Y si lo necesitas, hay versión completa en inglés.\n${a.q}`, chips: a.chips }); return out;
      }
      if (/(cuantas paginas|numero de paginas|que tan grueso)/.test(t)) {
        const p = S.product && byH[S.product] || byH["guia-de-campo-aves-de-colombia"]; const b = ((KB[p.handle] || {}).bullets || []).find((x) => /páginas/.test(x)); const a = need();
        out.push({ text: `${b ? `${T1(p)}: ${b.replace(/^.*?(\d[\d.]*\s*páginas).*$/, "$1")}` : `${T1(p)} es de formato completo`} 📖\n${a.q}`, products: [p], chips: a.chips }); return out;
      }
      if (/(es original|son originales|es pirata|es copia|es nuevo)/.test(t)) return about(`¡Claro! Somos la editorial: te llega nuevo y original, directo de nosotros ✅`);
      if (/(puedo recoger|recogerlo|recoger hoy|paso por (el|la)|ir a la tienda)/.test(t)) { S.lastQ = "city"; out.push({ text: `¡Sí! Compras aquí y lo recoges en 2 horas en Cali o Bogotá 📍 ¿En cuál te queda mejor?`, chips: ["Cali", "Bogotá", "Prefiero envío"] }); return out; }
      if (/(mas vendid|mas popular|el que mas venden|mas pedido|el mejor libro|cual es el mejor)/.test(t)) { const g = byH["guia-de-campo-aves-de-colombia"]; S.product = g.handle; S.userProduct = g.handle; return about(`El más querido es la **Guía de campo de las Aves de Colombia**: +35.000 vendidas 🙌`, S.who ? gA() : ask("who"), { products: [g] }); }
      if (/(dinosaurio|superheroe|princesa|carros|futbol)/.test(t) && /(hijo|hija|nino|nina|sobrin|nieto|peque|ama|le gusta)/.test(t)) { S.who = "nino"; S.kidsHome = true; return about(`De eso no tenemos 😄, pero a los niños que aman los animales les fascinan nuestras cartillas para colorear 🖍️`, ask("age")); }
      if (/(hotel|hostal|restaurante|oficina|empresa|negocio|consultorio|finca turistica)/.test(t) && /(libro|huesped|cliente|recepcion|decorar|regalo|para (mis|los))/.test(t)) { S.lastQ = null; out.push({ text: `¡Qué buena idea! 🙌 Libros de mesa como Las Aves más Hermosas lucen muy bien en recepción, y para empresas hay condiciones por cantidad.\n¿Más o menos cuántas unidades necesitarías?`, chips: ["1 a 3", "4 a 10", "Más de 10"], cta: "wa" }); S.lastQ = "units"; return out; }
      if (/(solo (estoy )?mirando|solo miro$|nada en especial|curioseando)/.test(t) && !/gracias/.test(t)) S.lastQ = "intro";
      if (S.lastQ === "intro") {
        if (/(solo (estoy )?mirando|solo miro|nada en especial|curioseando|chismoseando)/.test(t)) { S.lastQ = null; const g = byH["guia-de-campo-aves-de-colombia"]; out.push({ text: `¡Mira con toda calma! 👀 Lo más querido es la ${T1(g)}, y para regalar, Las Aves más Hermosas de Colombia.\n¿Te muestro alguna?`, products: [g], chips: ["La Guía de campo", "Las Aves más Hermosas", "Gracias, solo miro"] }); return out; }
        if (/(me gustan las aves|me gusta la naturaleza|me encantan|soy pajarero|aves)/.test(t)) { S.who = S.who || "yo"; const a = ask("use"); out.push({ text: `¡Qué bien, estás en el lugar indicado! 🐦 ${a.q}`, chips: a.chips }); return out; }
      }
      // ¿ya tienes guía? (tras binoculares o tours)
      if (/^(si,? )?ya (la |lo )?tengo$|^ya tengo guia$/.test(tiny) && S.lastQ !== "upsell") { const a = gA(); out.push({ text: `¡Genial, vas un paso adelante! 🙌 ${a.q}`, chips: a.chips }); return out; }
      if (/^(aun no|todavia no|no tengo|no la tengo)$/.test(tiny) && prevQ === "hasGuide") { const g = byH["guia-de-campo-aves-de-colombia"]; S.product = g.handle; S.userProduct = g.handle; out.push(answerThenProbe(`Entonces te va a servir la ${T1(g)}: ${short(g)} 🐦`, [g])); return out; }
      // cantidades (empresas, hoteles, colegios)
      if ((prevQ === "units" && /(\d|unidad|pocos|varios|muchos|mas de|docena|cajas?)/.test(tiny)) || /^(1 a 3|4 a 10|mas de 10)$/.test(tiny)) { S.handoff = true; out.push({ text: `¡Perfecto! Le paso tu caso al área comercial con esa cantidad 🙌 Te escriben pronto con una propuesta.`, chips: ["Gracias"], cta: "wa" }); return out; }
      if (/^\d{1,3}$/.test(tiny) && prevQ !== "age") { out.push({ text: `¿“${tiny}” es la cantidad que necesitas? 😊 Si es así, cuéntame de cuál libro y te ayudo.`, chips: ["Guía de campo de las aves", "Las Aves más Hermosas", "Hablar con un asesor"] }); return out; }
      if (prevQ === "popular" && (YES || /cuentame/.test(tiny))) { const g = byH["guia-de-campo-aves-de-colombia"]; S.product = g.handle; S.userProduct = g.handle; S.lastQ = "who"; out.push({ text: `¡Claro! Lo más pedido es la ${T1(g)} (+35.000 vendidas) 🙌 y para regalar, Las Aves más Hermosas de Colombia.
¿Lo buscarías para ti o para regalar?`, products: [g], chips: Q.who.chips }); return out; }
      if (/(agregala|agregalo|al carrito|anadir)/.test(t) && !(S.product && byH[S.product])) { out.push({ text: `¡Con gusto! 😊 ¿Cuál te agrego?`, chips: ["Guía de campo de las aves", "Las Aves más Hermosas", "Guía de mamíferos"] }); return out; }
      if (/^(asi esta bien|asi esta perfecto|esta bien asi|asi)$/.test(tiny) && prevQ !== "upsell") { const a = S.recommended && S.product ? { q: S.city ? closeQ() : "¿A qué ciudad te la enviamos?", chips: S.city ? close(byH[S.product]) : Q.city.chips } : gA(); out.push({ text: `¡Perfecto! 🙌 ${a.q}`, chips: a.chips }); return out; }
      if (/^igual prefiero (la otra|otra)|^prefiero la otra|^me quedo con la otra/.test(tiny)) { S.lastQ = null; out.push({ text: `¡Te entiendo y respeto tu elección! 🙌 Si quieres algo que la complemente, como la libreta de campo, aquí estoy.\n¿Te ayudo con algo más?`, chips: ["Ver la libreta", "No, gracias"] }); return out; }
      if (/^ver la libreta$/.test(tiny)) { const l = byH["accesorios-libreta-notas-pajarear-campo"]; S.product = l.handle; S.userProduct = l.handle; out.push(answerThenProbe(`${T1(l)} · ${fmt(l.price)}: ${short(l)} 📓`, [l])); return out; }
      if (/^(gracias,? solo miro|solo miro gracias)$/.test(tiny)) { out.push({ text: `¡Con gusto! 😊 Aquí estoy si te surge cualquier duda.`, chips: ["Tengo otra pregunta"] }); return out; }
      if (/^(aves|pajaros|pajaritos|las aves|birds)$/.test(tiny)) { S.interest.push("aves"); const a = S.who ? gA() : { q: "¿Es para salir a verlas o para disfrutarlas en casa?", chips: ["Para salir a campo", "Para la casa", "Es un regalo"] }; if (!S.who) S.lastQ = "use"; out.push({ text: `¡Nos encantan las aves! 🐦 Tenemos guías para identificarlas y libros de fotografía.\n${a.q}`, chips: a.chips }); return out; }
      if (/(como es por dentro|por dentro)/.test(t) && !(S.product && byH[S.product])) { out.push({ text: `¡Con gusto te muestro! 😊 ¿De cuál libro?`, chips: ["Guía de campo de las aves", "Las Aves más Hermosas", "Guía de mamíferos"] }); return out; }
      /* 1c. conversación humana: lo que el cliente dice, aunque sea mínimo, tiene respuesta y seguimiento */
      const guideAsk = () => ask(nextQ() || (S.recommended ? "city" : "who"));
      const reAsk = (q) => (q && Q[q] ? ask(q) : guideAsk());
      // saludo a mitad de conversación: se devuelve el saludo y se retoma donde íbamos
      if (S.greeted && /^(hola+|holi|hey|buenas|buenas tardes|buenas noches|buenos dias|buen dia|que tal|hola de nuevo|ola)$/.test(tiny)) {
        const a = prevQ && Q[prevQ] ? ask(prevQ) : S.recommended && S.product ? { q: closeQ(), chips: close(byH[S.product]) } : null;
        out.push(a ? { text: `${hello(t)} de nuevo${nm()}! 😊 Sigamos: ${low(a.q)}`, chips: a.chips } : { text: `${hello(t)}${nm()}! 😊 Cuéntame, ¿en qué te puedo ayudar?`, chips: ["Busco un regalo", "Precios y envíos", "Ayúdame a elegir"] });
        return out;
      }
      if (/^tengo otra pregunta$|^otra pregunta$|^una pregunta$|^primero una pregunta$/.test(tiny)) { const p = S.product && byH[S.product]; const fl = p ? faqList(p).filter((x) => !S.faqSeen.includes(x.k)).slice(0, 3).map((x) => x.label) : []; out.push({ text: `¡Claro! Cuéntame, ¿cuál es tu pregunta? 😊`, chips: fl.length ? fl : ["Envíos", "Pagos", "Hablar con un asesor"] }); return out; }
      if (/^otra ciudad$|^otro municipio$|^other city$/.test(tiny) && S.lang !== "en") { S.lastQ = "city"; out.push({ text: `¡Claro! ¿Cuál es tu ciudad o municipio? Escríbela y te confirmo el envío 🚚`, chips: ["Barranquilla", "Bucaramanga", "Pereira"] }); return out; }
      if (/^todo claro$|^todo bien$|^nada mas$|^eso es todo$/.test(tiny)) { out.push({ text: `¡Qué bueno${nm()}! 💚 Gracias por escribirnos. ¿Te dejo guardado lo que vimos?`, chips: S.product ? ["Sí, guárdalo", "No hace falta"] : ["Tengo otra pregunta"] }); S.lastQ = S.product ? "save" : null; return out; }
      if (I.price.test(t) && !I.shipping.test(t) && !S.product && !prods[0] && !/(guia|guias|aves|libro|libros|mamifer|binocular)/.test(t)) { out.push({ text: `¡Con gusto! 😊 Las guías regionales están desde ${fmt(69800)} y la Guía de campo de las Aves en ${fmt(byH["guia-de-campo-aves-de-colombia"].price)} con obsequio 🎁\n¿Cuál te interesa?`, chips: ["Guía de campo de las aves", "Las Aves más Hermosas", "Guía de mamíferos"] }); S.lastQ = null; return out; }
      if (/^ya pague$|^listo ya pague$|^ya lo pague$/.test(tiny)) { S.handoff = true; out.push({ text: `¡Qué alegría${nm()}! 🙌 Apenas se confirme te escribimos con el número de guía 🚚 ¡Gracias por elegir Ensifera! 💚`, chips: ["Gracias"] }); return out; }
      if (/^tuve un problema|no me deja pagar|me rechazo|rechazado|no pude pagar/.test(tiny)) { out.push({ text: `Uy, lo resolvemos 🙏 Puedes intentar con PSE o Nequi, o pagar contra entrega. ¿Cuál prefieres?`, chips: ["PSE", "Nequi", "Contra entrega"] }); return out; }
      if (/^espero al asesor$/.test(tiny)) { out.push({ text: `¡Perfecto! 🙌 Ya viene en camino. Si mientras tanto te surge algo, aquí estoy 💚`, chips: ["Tengo otra pregunta"] }); return out; }
      if (/^(si |mejor )?(sigamos|sigamos (aqui|contigo|por aqui)|contigo|retomemos|retomar|continuemos|sigo aqui|aqui esta bien)$/.test(tiny)) { const a = S.recommended && S.product ? { q: closeQ(), chips: close(byH[S.product]) } : guideAsk(); out.push({ text: `¡Con gusto${nm()}! 😊 ${a.q}`, chips: a.chips }); return out; }
      if (/^(chao|chau|adios|bye|hasta luego|hasta pronto|nos vemos|manana te escribo|luego te escribo|despues te escribo|te escribo luego|te escribo manana|ok gracias|listo gracias|bueno gracias|gracias chao|sigo aqui luego|todo claro gracias)\b/.test(tiny)) {
        S.lastQ = "save";
        out.push({ text: `¡Con mucho gusto${nm()}! 💚 Aquí estaré cuando quieras.${S.product ? ` ¿Te dejo guardado lo que vimos para retomarlo fácil?` : " ¡Que tengas un lindo día! 🐦"}`, chips: S.product ? ["Sí, guárdalo", "No hace falta"] : ["Tengo otra pregunta"] });
        return out;
      }
      if (S.lastQ === "save" && (YES || /guardalo|guardalo/.test(tiny))) { S.lastQ = null; out.push({ text: channel === "web" ? `¡Listo, guardado! 🙌 Si me dejas tu WhatsApp te mando el resumen con fotos 📲` : `¡Listo, te lo dejo guardado! 🙌 Cuando quieras me escribes y seguimos 💚`, chips: channel === "web" ? ["Te dejo mi número", "Así está bien"] : ["Gracias"] }); return out; }
      if (S.lastQ === "save" && (NO || /no hace falta|asi esta bien/.test(tiny))) { S.lastQ = null; out.push({ text: `¡Perfecto! Gracias por escribirnos 💚 Aquí estoy si te surge cualquier duda.`, chips: ["Tengo otra pregunta"] }); return out; }
      if (/^(ja|je|ji|js)+$|^(jaja|jeje|jiji|lol|xd+)/.test(tiny)) { const a = reAsk(prevQ); out.push({ text: `😄 ${a.q}`, chips: a.chips }); return out; }
      if (/(celular|ropa|zapato|comida|carro|moto|computador|televisor|perfume|maquillaje|cerveza|medicamento|muebles|juguetes de)/.test(t) && !prods[0]) {
        out.push({ text: `Uy, eso no lo manejamos 😅 Lo nuestro son guías y libros de naturaleza, binoculares y cartillas para niños 📚\n¿Buscas algo para ti o para regalar?`, chips: Q.who.chips }); S.lastQ = "who"; return out;
      }
      if (/(aburrid|no tengo nada que hacer|que hago hoy|que plan)/.test(t)) {
        S.who = S.who || "yo"; S.use = S.use || "campo"; S.lastQ = "level";
        out.push({ text: `¡Te tengo un plan! 🌿 Salir a ver aves es de lo más relajante, y Colombia tiene más especies que cualquier otro país.\n¿Alguna vez has salido a pajarear?`, chips: ["Nunca", "Alguna vez", "Sí, seguido"] }); return out;
      }
      if (S.lastQ === "level" && /^(nunca|alguna vez|pocas veces|si seguido|seguido)$/.test(tiny)) S.level = /seguido/.test(tiny) ? "experto" : "inicio";
      // avistamiento: "vi un colibrí", "tengo un barranquero en el patio", "¿qué pájaro es…?" → curiosidad + puente a la guía
      const BIRD = /(colibri|tucan|loro|guacamaya|barranquero|azulejo|toche|garza|carpintero|buho|lechuza|tangara|canario|mirla|pajarito|pajaro|ave|aves|perico|gavilan|aguila|halcon|pava|paloma|golondrina|chamon|cucarachero|sirirí|siriri)/;
      if (BIRD.test(t) && /(vi un|vi una|vimos|tengo un|tengo una|hay un|hay una|llega(n)? a mi|en mi (ventana|patio|jardin|casa|balcon|finca)|que (pajaro|ave) es|como se llama (el|este|ese) (pajaro|ave)|identificar (un|este|ese))/.test(t)) {
        S.who = S.who || "yo"; S.use = S.use || "campo"; S.interest.push("aves"); S.sighting = true;
        const fact = /colibri/.test(t) ? "Colombia es de los países con más colibríes del mundo 💚" : /barranquero/.test(t) ? "El barranquero es de las aves más bonitas, con su cola en forma de raqueta 💚" : /tucan/.test(t) ? "Los tucanes son un espectáculo 🤩" : /(loro|guacamaya|perico)/.test(t) ? "¡Loros y guacamayas son pura alegría! 🦜" : /azulejo|mirla|toche|tangara/.test(t) ? "Es de los visitantes más lindos de los jardines 💚" : "Ver aves desde casa es de los planes más lindos 💚";
        const curious = /que (pajaro|ave) es|como se llama|identificar/.test(t);
        if (!S.city) { S.lastQ = "city"; out.push({ text: `${curious ? "¡Me encanta que preguntes! 😊 Por la descripción pueden ser varias especies." : "¡Qué maravilla! 😍 " + fact}\n¿En qué ciudad lo viste? Te digo con qué guía lo identificas.`, chips: ["Bogotá", "Medellín", "Cali", "Otra ciudad"] }); return out; }
        const reg = findRegion(norm(S.city)), gp = byH[(reg && reg.guide) || "guia-de-campo-aves-de-colombia"];
        S.product = gp.handle; S.userProduct = gp.handle; S.lastQ = "level";
        out.push({ text: curious ? "¡Buena pregunta! 😊" : `¡Qué maravilla! 😍 ${fact}` });
        out.push({ text: `Con ${T1(gp)} lo identificas fácil: ${short(gp)}.\n¿Ya pajareas o es tu primer avistamiento?`, products: [gp], chips: ["Es mi primera vez", "Ya pajareo"] });
        return out;
      }
      if (S.sighting && city && prevQ === "city") {
        const reg = findRegion(norm(city.c)), gp = byH[(reg && reg.guide) || "guia-de-campo-aves-de-colombia"];
        S.product = gp.handle; S.userProduct = gp.handle; S.lastQ = "level"; S.sighting = false;
        out.push({ text: `¡${cityN()} tiene aves hermosas! 🐦 Con ${T1(gp)} lo identificas: ${short(gp)}.\n¿Ya pajareas o es tu primer avistamiento?`, products: [gp], chips: ["Es mi primera vez", "Ya pajareo"] });
        return out;
      }
      // elección de medio de pago (botones): respuesta concreta, no repetir la lista
      if (/^(a )?cuotas$|^addi$|^pagar a cuotas$/.test(tiny)) { const a = S.product ? null : guideAsk(); out.push({ text: `¡Claro! Con Addi pagas a cuotas y la aprobación es en minutos 💳 ${a ? a.q : S.city ? closeQ() : "¿A qué ciudad te lo enviamos?"}`, chips: a ? a.chips : S.city ? close(byH[S.product]) : Q.city.chips }); return out; }
      if (/^(tarjeta|pse|tarjeta o pse|nequi|transferencia|llave|bancolombia|daviplata)$/.test(tiny)) { const a = S.product ? null : guideAsk(); out.push({ text: `¡Perfecto! En el link de pago eliges ${tiny === "tarjeta o pse" ? "tarjeta o PSE" : tiny} y queda seguro 🔒 ${a ? a.q : S.city ? closeQ() : "¿A qué ciudad te lo enviamos?"}`, chips: a ? a.chips : S.city ? close(byH[S.product]) : Q.city.chips }); return out; }
      if (/^(contra ?entrega|si,? contra ?entrega|pago contra ?entrega)$/.test(tiny)) { out.push({ text: `¡Claro! 💵 En ciudades principales pagas al recibir. ${S.city ? `A ${cityN()} aplica 🙌 ${S.product ? closeQ() : guideAsk().q}` : "¿A qué ciudad te lo enviamos?"}`, chips: S.city ? (S.product ? close(byH[S.product]) : Q.who.chips) : Q.city.chips }); if (!S.city) S.lastQ = "city"; return out; }
      // sí / no / mensajes ilegibles, según la pregunta pendiente (los flujos con manejo propio siguen abajo)
      if (YES && prevQ === "inside") { t = "me encanta"; tiny = t; YES = false; }
      const own = ["inside", "upsell", "combo", "price_why", "doubt", "competitor", "save"].includes(prevQ);
      const lettersOnly = tiny.replace(/ /g, "");
      const gib = !prods[0] && !city && !YES && !NO && !own && (lettersOnly.length === 0 || (lettersOnly.length <= 2 && !/^\d+$/.test(lettersOnly)) || /^(asd|qwe|zxc|sdf|hjk|xd)/.test(lettersOnly) || /^[bcdfghjklmnpqrstvwxz]{5,}$/.test(lettersOnly));
      const gibOwn = own && !prods[0] && !city && !YES && !NO && (lettersOnly.length === 0 || (lettersOnly.length <= 2 && !/^\d+$/.test(lettersOnly)) || /^(asd|qwe|zxc|sdf|hjk|xd)/.test(lettersOnly) || /^[bcdfghjklmnpqrstvwxz]{5,}$/.test(lettersOnly));
      if (gibOwn || (own && YES && prevQ !== "save")) { out.push({ text: `${pick("huh2", ["Perdona, no te entendí bien 😅", "Disculpa, no alcancé a entender 🙈"])} ¿Me lo repites o tocas una opción?`, chips: S.lastChips && S.lastChips.length ? S.lastChips : ["Tengo otra pregunta", "Hablar con un asesor"] }); return out; }
      if (gib && !(prevQ === "age" && /\d/.test(t))) {
        const a = prevQ && Q[prevQ] ? ask(prevQ) : null;
        out.push(a ? { text: `${pick("huh", ["Perdona, no te entendí bien 😅", "Uy, creo que se cortó el mensaje 😅", "Disculpa, no alcancé a entender 🙈"])} ${a.q}`, chips: a.chips } : { text: pick("huh0", ["¿Me cuentas un poquito más? 😊 Te ayudo con precios, envíos o a elegir el libro ideal.", "Estoy para ayudarte 😊 Cuéntame qué buscas y te oriento."]), chips: ["Busco un regalo", "Precios y envíos", "Ayúdame a elegir"] });
        return out;
      }
      if (/^(mmm+|hmm+|no se|no estoy seguro|no estoy segura|ni idea|no se cual)$/.test(tiny)) { if (prevQ === "closing") { S.lastQ = "doubt"; out.push({ text: `¡Sin afán! 😊 ¿Hay algo que te haga dudar? A veces lo resolvemos en un minuto.`, chips: ["El precio", "Si le va a gustar", "Comparar con otra", "Nada, solo lo pienso"] }); return out; } const a = reAsk(prevQ); out.push({ text: `¡Sin afán, te ayudo! 😊 ${a.q}`, chips: a.chips }); return out; }
      // después de pasar con un humano, un "ok"/"sí" no reabre la venta
      if (S.handoff && (YES || NO || gib)) { out.push({ text: `¡Gracias${nm()}! 🙏 El equipo ya tiene tu caso y te escribe pronto. Si quieres agilizar, compárteme el número de pedido o el celular de la compra.`, chips: ["Tengo otra pregunta"] }); return out; }
      if ((YES || /^(me gusta|me encanta|esta lindo|esta linda|que bonito|que bonita|super|genial|me sirve)$/.test(tiny)) && !own) {
        if (S.recommended && S.product && !["who", "likes", "use", "level", "age", "where"].includes(prevQ)) { S.lastQ = S.city ? "closing" : "city"; out.push({ text: `¡Qué bueno! 🙌 ${S.city ? closeQ() : "¿A qué ciudad te lo enviamos?"}`, chips: S.city ? close(byH[S.product]) : Q.city.chips }); return out; }
        if (prevQ === "city") { out.push({ text: `¡Genial! ¿En qué ciudad estás? 😊`, chips: Q.city.chips }); return out; }
        if (prevQ && Q[prevQ]) { S.ambig = (S.ambig || 0) + 1; const a = ask(prevQ); out.push({ text: S.ambig > 1 ? `¡Dale! Tócame una opción y seguimos 👇` : `¡Genial! 😊 Para recomendarte bien: ${low(a.q)}`, chips: a.chips }); return out; }
        const a = guideAsk(); out.push({ text: `¡Perfecto! 🙌 ${a.q}`, chips: a.chips }); return out;
      }
      if (NO && !own) {
        if (prevQ === "closing") { S.lastQ = "doubt"; out.push({ text: `¡Tranquilo, sin presión! 😊 ¿Hay algo que te haga dudar? A veces lo resolvemos en un minuto.`, chips: ["El precio", "Si le va a gustar", "Comparar con otra", "Nada, solo lo pienso"] }); return out; }
        if (!prevQ || prevQ === "intro") { out.push({ text: `¡Sin problema! 😊 Aquí estoy si te surge algo. Si quieres, te cuento qué es lo más pedido.`, chips: ["Sí, cuéntame", "Gracias"] }); S.lastQ = "popular"; return out; }
        if (prevQ === "who" || prevQ === "likes" || prevQ === "use") { S.lastQ = null; out.push({ text: `¡Sin problema! Cuéntame qué estás buscando y te oriento 😊`, chips: ["Busco un regalo", "Precios y envíos", "Ayúdame a elegir"] }); return out; }
        if (prevQ === "level" || prevQ === "where") { S.level = S.level || "inicio"; const a = gA(); out.push({ text: `¡Tranquilo, no hace falta experiencia! 😊 ${a.q}`, chips: a.chips }); return out; }
        // cualquier otro "no/nada": aceptarlo con amabilidad y ofrecer una salida útil
        S.lastQ = "popular"; out.push({ text: `¡Sin problema! 😊 Si quieres, te cuento qué es lo más pedido.`, chips: ["Sí, cuéntame", "Gracias"] }); return out;
      }
      if (/^(precios y envios|envios y pagos)$/.test(tiny)) t = "envios";
      if (/^(la |una )?guia( de aves| de campo| de pajaros)?$/.test(tiny) && !prods[0]) { prods = [byH["guia-de-campo-aves-de-colombia"]]; S.product = prods[0].handle; S.userProduct = prods[0].handle; }
      if (/^(el |un )?libro$/.test(tiny) && !prods[0] && !S.product) { out.push({ text: `¡Con gusto! ¿Cuál libro te interesa? 📚`, chips: ["Guía de campo de las aves", "Las Aves más Hermosas", "Guía de mamíferos"] }); return out; }
      if (prevQ === "likes" && /^(libros?|libro bonito|libros lindos|leer|lectura)$/.test(tiny)) S.likes = "casa";
      /* 2a. PRIMER mensaje que llega de Click to WhatsApp (texto prellenado del anuncio:
         "Quiero el libro de las Aves más hermosas", "Quiero más información", "Precio?").
         Nunca se queda sin respuesta: saludo cálido + qué es + precio/obsequio/envío
         (respuesta directa) + UNA pregunta para entender para quién es. */
      const strong = /(deseo adquirir|quiero adquirir|quiero comprar|deseo comprar|me interesa comprar|me (lo|la) llevo|lo quiero ya|la quiero ya|quiero pedir(lo|la)?)/.test(t);
      const soft = /(quiero|me interesa|info|informacion|mas detalles|vi (el|su|este|un|una) (anuncio|video|post|publicacion|reel)|precio|cuanto|disponible|tienen|hay )/.test(t);
      if ((S.turns === 1 || (S.ctwaPending && prods[0])) && !strong && (soft || prods[0] || I.greet.test(t)) && S.entry === "ad" && channel === "whatsapp" && !(!prods[0] && (I.shipping.test(t) || I.store.test(t) || I.payment.test(t) || I.trust.test(t) || I.human.test(t))) && !(S.adIntro && !prods[0] && !/(info|informacion|detalles|me interesa)/.test(t))) {
        S.ctwaPending = false;
        const hi = S.turns === 1 ? `${hello(t)}${nm()}! 👋 Soy Ensi, de Ensifera Editores 🐦` : "¡Buenísima elección! 🙌";
        if (S.adIntro && cur) {
          // el saludo automático del anuncio ya dio precio y envío: no lo repetimos, vamos al grano
          S.userProduct = cur.handle; const g = gift(cur); const a = ask("who");
          out.push({ text: `${hello(t)}! 😊 Con gusto. ${T1(cur)}: ${short(cur)}${g ? `, y va con ${g} de obsequio 🎁` : "."}\n${a.q}`, products: [cur], chips: [a.chips[0], a.chips[1], "Lo quiero ya"] });
          return out;
        }
        if (!cur) {
          out.push({ text: `${hi}\n¿Qué libro viste en el anuncio? 😊`, chips: ["Guía de campo de las aves", "Las Aves más Hermosas", "Guía de mamíferos"] });
          S.lastQ = "who"; S.ctwaPending = true; return out;
        }
        S.userProduct = cur.handle;
        const g = gift(cur);
        let q, chips;
        if (cur.cat === "optica") { const a = ask("level"); q = a.q; chips = [...a.chips.slice(0, 2), "Lo quiero ya"]; S.who = S.who || "yo"; S.use = "campo"; S.interest.push("binos"); }
        else if (cur.cat === "ninos") { S.who = "nino"; const a = ask("age"); q = a.q; chips = [...a.chips, "Lo quiero ya"]; }
        else if (cur.cat === "mesa") { S.lastQ = "who"; q = "¿Es para tu casa o para regalar? 🎁"; chips = ["Para mi casa", "Es un regalo", "Lo quiero ya"]; }
        else { const a = ask("who"); q = a.q; chips = [a.chips[0], a.chips[1], "Lo quiero ya"]; }
        out.push({ text: `${hi}\n${T1(cur)}: ${short(cur)}.`, products: [cur] });
        out.push({ text: `Está en ${price(cur)}${g ? ` + ${g} de obsequio 🎁` : ""}, con ${ship()} 🚚\n${q}`, chips });
        return out;
      }
      /* 2b. intención alta (mensaje típico del anuncio: "Hola! deseo adquirir la guía…"): cerrar, no interrogar */
      if ((strong || /(la quiero|lo quiero|quiero (el|la) (libro|guia))/.test(t)) && cur) {
        const g = gift(cur);
        S.recommended = cur.handle; S.lastQ = S.city ? "closing" : "city";
        const b2 = S.city ? `${Ship()} 🚚\n${channel === "web" ? "¿Te llevo al pago?" : "¿Te envío el link de pago?"}` : `${S.adIntro ? "" : "Envío gratis a ciudades principales 🚚\n"}¿A qué ciudad te la enviamos? Te la separo de una vez 😊`;
        const b1 = S.adIntro && S.turns === 1
          ? `¡Qué buena elección${nm()}! 🙌 ${T1(cur)} te queda con el precio de promoción${g ? ` y ${g} de obsequio 🎁` : ""}.`
          : `¡Excelente elección${nm()}! 🙌 ${T1(cur)} · ${price(cur)}${g ? ` + ${g} de obsequio 🎁` : ""}`;
        out.push(...two(b1, b2, { products: [cur], chips: S.city ? close(cur) : Q.city.chips, action: channel === "web" ? { type: "add", handle: cur.handle } : undefined }));
        return out;
      }
      if (/(que|cual) edicion|ultima edicion|edicion (es|3|tres|nueva)|version mas reciente/.test(t)) {
        const g = byH["guia-de-campo-aves-de-colombia"]; S.product = S.product || g.handle;
        out.push(answerThenProbe(`Es la más reciente: taxonomía eBird/Clements 2022 y QR con recursos en línea. En inglés va por la 4.ª edición.`, [g]));
        return out;
      }
      /* 2c. cliente orgánico que pide "información" sin decir qué busca: orientar con calidez */
      if ((/(catalogo|que (libros|productos) (tienen|manejan|venden)|que venden|que mas tienen|otras opciones|que otros)/.test(t) && !prods[0]) || (S.entry !== "ad" && !prods[0] && !cur && /(info|informacion|que tienen)/.test(t))) {
        out.push({ text: `¡Con mucho gusto! Tenemos guías de campo, libros de colección y cartillas para niños 📚\n¿Qué estás buscando?`, chips: ["Guías de campo", "Libros para regalar", "Para niños"] });
        S.lastQ = "who"; return out;
      }
      /* 2. acciones de compra */
      if (/te dejo mi numero|mi numero es|mi whatsapp/.test(t)) { out.push({ text: `¡Perfecto! ¿Me lo escribes aquí? (10 dígitos, ej. 300 123 4567) 📲`, chips: ["Mejor sigamos aquí"] }); return out; }
      if (/(agregala|agregalo|agregarla|agregarlo|al carrito|anadir)/.test(t) && cur && S.lastQ !== "upsell") {
        const u = upsellFor(cur);
        S.cartAdded = true;
        if (!u) { out.push({ text: `¡Hecho! Ya está en tu carrito 🛒 ¿Vamos a pagar?`, action: { type: "add", handle: cur.handle }, chips: ["Ir a pagar"] }); return out; }
        out.push({ text: `¡Hecho! Ya está en tu carrito 🛒`, action: { type: "add", handle: cur.handle } });
        out.push({ text: `${upsellLine(u)} ¿Te lo sumo?`, products: [u.p], chips: ["Sí, súmalo", "Ya lo tengo", "Ir a pagar"] });
        return out;
      }
      if (S.lastQ === "upsell" && S.pendingUpsell) {
        const q = byH[S.pendingUpsell];
        if (/(^si\b|sumalo|sumala|agregal|dale|de una|bueno|listo|me sirve|ok\b)/.test(t) && !/ya (lo|la) tengo|^no\b/.test(t)) {
          S.lastQ = null; S.pendingUpsell = null;
          out.push({ text: `¡Listo, sumado con descuento! 🙌 ${channel === "web" ? "¿Vamos a pagar?" : `Tu link actualizado:\n👉 ensifera.co/checkout/${cur ? cur.handle : "carrito"}+${q.handle}`}`, action: channel === "web" ? { type: "combo", handles: [q.handle] } : undefined, chips: channel === "web" ? ["Ir a pagar"] : ["Prefiero contra entrega", "Gracias"] });
          return out;
        }
        if (/(ya (lo|la) tengo|^no\b|solo|asi esta bien|sin eso|despues)/.test(t)) {
          S.lastQ = null; S.pendingUpsell = null;
          out.push({ text: `${/ya (lo|la) tengo/.test(t) ? "¡Perfecto, vas completo! 🙌" : "¡Listo!"} ${channel === "web" ? "¿Vamos a pagar?" : "Tu link sigue arriba 👆"}`, chips: channel === "web" ? ["Ir a pagar", "Tengo otra pregunta"] : ["Prefiero contra entrega", "Gracias"] });
          return out;
        }
      }
      if (/ir a pagar|link de pago|envia(me)? el link|pagar ya|terminar (la )?compra/.test(t)) {
        S.lastQ = null;
        if (channel === "web") S.checkout = true;
        if (channel === "web") out.push({ text: `¡Vamos! 🙌 Son 3 pasos y ves el envío exacto antes de pagar.`, action: { type: "checkout", handle: cur && cur.handle } });
        else {
          const u = S.city && !S.offered.length && upsellFor(cur); S.linkSent = true;
          out.push({ text: `¡Genial${nm()}! Tu link de pago seguro 👇\nensifera.co/checkout/${cur ? cur.handle : "carrito"}${S.city ? "" : "\n¿A qué ciudad lo enviamos?"}`, chips: u ? undefined : S.city ? ["Prefiero contra entrega", "Gracias"] : Q.city.chips });
          if (u) out.push({ text: `${upsellLine(u)} ¿Te lo sumo al link?`, products: [u.p], chips: ["Sí, súmalo", "Así está bien"] });
        }
        return out;
      }
      if (/contra ?entrega/.test(t) && /(prefiero|quiero|si|pagar)/.test(t)) { out.push({ text: `¡Claro! 💵 Para programarlo necesito nombre, cédula, dirección con barrio y correo. ¿Me los compartes?`, chips: ["Prefiero pagar en línea"] }); return out; }
      if (/(por dentro|interior|fotos|ver paginas|como es)/.test(t) && cur) { out.push({ text: `¡Mira! 👇 ${cur.cat === "guias" ? "Cada especie con ilustración, mapa y datos en la misma página." : cur.cat === "ninos" ? "Dibujos grandes para colorear, con el nombre de cada animal." : cur.cat === "optica" ? "Te dejo las fotos y las especificaciones en la ficha." : cur.cat === "accesorios" ? "Fichas de identificación y páginas para tus registros." : "Fotos a página completa, para hojear y disfrutar."}\n¿Es lo que tenías en mente?`, products: [cur], chips: ["Me encanta", "Tengo una duda", "Muéstrame otra opción"] }); S.lastQ = "inside"; return out; }
      if (prevQ === "inside" && cur) {
        if (/(me encanta|me gusta|lindo|linda|hermos|perfect|es lo que|justo|genial|si\b)/.test(t)) { S.recommended = S.recommended || cur.handle; S.lastQ = "closing"; out.push({ text: `¡Qué bueno que te gustó! 😍 ${S.city ? closeQ() : "¿A qué ciudad te la enviamos?"}`, products: [cur], chips: S.city ? close(cur) : Q.city.chips }); return out; }
        if (/duda/.test(t)) { const fl = faqList(cur).filter((f) => !S.faqSeen.includes(f.k)).slice(0, 3).map((f) => f.label); out.push({ text: `¡Claro! ¿Cuál es tu duda? 👇`, chips: fl.length ? fl : ["Envíos", "Pagos"] }); S.lastQ = null; return out; }
        if (/otra|opcion|diferente/.test(t)) { const alts = (KB[cur.handle]?.combo || []).map((h) => byH[h]).filter((x) => x && x.cat === cur.cat).slice(0, 2); const al = alts.length ? alts : CAT.filter((x) => x.cat === cur.cat && x.handle !== cur.handle).slice(0, 2); out.push({ text: `¡Claro! ¿Qué no te convenció: el estilo, el tamaño o el precio?`, products: al, chips: ["El estilo", "El tamaño", "El precio"] }); S.lastQ = "price_why"; return out; }
      }

      /* 3. objeciones: primero entender el porqué */
      if (/ayerbe|otra guia|otra editorial|la de miles o/.test(t)) {
        out.push({ text: `¡Linda obra la de Ayerbe! Nosotros editamos la de **Miles McMullan**. ¿Qué es lo que más te gusta de esas ilustraciones?`, chips: ["El estilo del dibujo", "Que sean más grandes", "Me la recomendaron"] });
        S.lastQ = "competitor"; return out;
      }
      if (S.lastQ === "competitor") {
        out.push(...two(`Te entiendo 🙂 La McMullan se destaca en campo: tamaño mano, ~2.000 mapas en la misma página y taxonomía eBird.`, `Por eso la usan la mayoría de guías del país. ¿Te muestro unas páginas para comparar?`, { products: [byH["guia-de-campo-aves-de-colombia"]], chips: ["Sí, muéstrame", "Igual prefiero la otra"] }));
        S.lastQ = null; S.product = "guia-de-campo-aves-de-colombia"; return out;
      }
      if (S.lastQ === "price_why") {
        S.lastQ = null;
        if (/presupuesto|plata|alcanza|mes|quincena|descuento|precio|caro/.test(t)) {
          const alt = cur && /guia-de-campo|field-guide/.test(cur.handle) ? byH["guia-aves-andes-colombianos"] : cur && cur.cat === "mesa" ? byH["libros-alas-de-colombia-arte-color-vuelo"] : cur && cur.cat === "optica" ? byH["binoculares-megrezo-10-42"] : null;
          const tl = story("price");
          out.push({ text: `Busquemos que te quede cómodo 🙌 Puedes pagar a cuotas o contra entrega, y el envío va incluido.${tl ? "\n" + tl : ""}` });
          out.push({ text: alt ? `O si prefieres algo más liviano: ${T1(alt)} · ${fmt(alt.price)}.\n¿Cuál te sirve más?` : `¿Cuál te sirve más?`, products: alt ? [alt] : undefined, chips: alt ? ["Pagar a cuotas", "Ver la más económica"] : ["Pagar a cuotas", "Contra entrega"] });
        } else {
          const a = ask(nextQ() || "use");
          out.push({ text: `Entonces lo importante es que aciertes 🙌 ${a.q}`, chips: a.chips });
        }
        return out;
      }
      if (S.lastQ === "doubt") {
        S.lastQ = null;
        if (/precio|plata|caro/.test(t)) { S.lastQ = "price_why"; return reply("es el presupuesto"); }
        if (/gustar|le guste/.test(t)) { out.push({ text: `Es normal 😅 Va con tarjeta y sin precio, y si llega con defecto lo cambiamos.\n${ask("likes").q}`, chips: Q.likes.chips }); return out; }
        if (/comparar|otra/.test(t)) { out.push({ text: `¡Bien hecho! ¿Con cuál la comparas? Te digo las diferencias con honestidad.`, chips: ["Con una app", "Con otra guía", "Con otro libro de Ensifera"] }); S.lastQ = "competitor"; return out; }
        out.push({ text: `¡Perfecto! ¿Te guardo el carrito y te escribo por WhatsApp? 📲`, chips: ["Te dejo mi número", "No, gracias"] }); return out;
      }
      if (I.expensive.test(t) && !(budget && /presupuesto|hasta|tengo/.test(t))) {
        S.objections.push("precio");
        out.push({ text: `${pick("emp_price", ["Te entiendo, es una inversión.", "Tiene sentido mirarlo con calma."])} ¿Es más por el presupuesto o porque no sabes si es la indicada?`, chips: ["Es el presupuesto", "No sé si es la indicada", "Busco descuento"] });
        S.lastQ = "price_why"; return out;
      }
      if (I.later.test(t)) {
        S.objections.push("lo pienso");
        out.push({ text: `¡Claro${nm()}, con calma! ¿Qué te hace dudar? A veces lo resolvemos en un minuto 🙂`, chips: ["El precio", "Si le va a gustar", "Comparar con otra", "Nada, solo lo pienso"] });
        S.lastQ = "doubt"; return out;
      }
      /* 3b. preguntas frecuentes: se proponen como botones, cada respuesta va corta */
      if (/(preguntas frecuentes|lo que mas preguntan|dudas (comunes|frecuentes)|que mas debo saber)/.test(t)) {
        const p = cur || byH["guia-de-campo-aves-de-colombia"];
        const fs = faqList(p).filter((f) => !S.faqSeen.includes(f.k)).slice(0, 3);
        out.push({ text: fs.length ? `Esto es lo que más nos preguntan 👇` : `¡Ya vimos las más comunes! ¿Tienes otra duda?`, products: [p], chips: fs.length ? fs.map((f) => f.label) : ["Hablar con un asesor"] });
        return out;
      }
      {
        const p0 = cur || null;
        const all = [...faqList(p0), ...Object.values(window.PFAQ || {}).flat()];
        const f = all.find((x) => x.re.test(t) || norm(x.label) === t);
        if (f && !(f.k === "warranty" && !(p0 && p0.cat === "optica")) && !(f.k === "size" && I.binos.test(t))) {
          const pp = p0 && (window.PFAQ[p0.cat] || []).includes(f) ? p0 : f.k === "songs" ? byH["libros-las-aves-mas-hermosas-de-colombia"] : p0;
          if (!S.faqSeen.includes(f.k)) S.faqSeen.push(f.k);
          const ans = faqAnswer(f, pp);
          if (S.recommended && pp) { out.push({ text: `${ans}\n${closeQ()}`, products: pp ? [pp] : undefined, chips: withFaq(close(pp).slice(0, 2), pp) }); return out; }
          out.push(answerThenProbe(ans, pp ? [pp] : undefined)); return out;
        }
      }
      if (/(y )?si no (me|le) (gusta|encanta|sirve)/.test(t)) { out.push({ text: `Te entiendo 💚 Va con tarjeta y sin precio en el paquete, y si llega con cualquier defecto lo cambiamos sin costo.\n${S.who === "regalo" && !S.likes ? ask("likes").q : "¿Te ayudo a elegir el que más le pueda gustar?"}`, chips: S.who === "regalo" && !S.likes ? Q.likes.chips : ["Sí, ayúdame", "Ya lo tengo claro"] }); return out; }
      if (I.trust.test(t) || /si no (me|le) gusta/.test(t)) {
        out.push({ text: `¡Claro que sí! 💚 Somos la editorial de la Guía de campo (+35.000 vendidas), con tiendas en Cali y Bogotá y 4,9★ en Google.\n¿Prefieres pagar al recibir para estar tranquilo?`, chips: ["Sí, contra entrega", "Prefiero pagar en línea"] });
        return out;
      }
      if (I.app.test(t)) {
        const g = byH["guia-de-campo-aves-de-colombia"]; S.product = g.handle;
        const st = story("app");
        out.push(answerThenProbe(`¡Se complementan! La guía no necesita señal y te deja comparar especies parecidas lado a lado.${st ? "\n" + st : ""}`, [g]));
        return out;
      }
      if (/(contiene|trae|tiene|incluye|estan).*(andes|regional|region)|(andes|regional).*(contiene|trae|incluye)/.test(t)) {
        const g = byH["guia-de-campo-aves-de-colombia"]; S.product = g.handle;
        out.push({ text: `¡Sí! La nacional trae todas las aves del país, incluidas las de los Andes; la regional es más liviana.\n¿Pajareas solo en los Andes o en varias regiones?`, products: [g], chips: ["Solo en los Andes", "En varias regiones"] });
        S.lastQ = "where"; return out;
      }

      /* 4. preguntas informativas: respuesta corta + 1 pregunta */
      if (I.updated.test(t)) { out.push(answerThenProbe(`¡Sí! 🙌 Taxonomía eBird/Clements 2022; la de Mamíferos trae las 553 especies a 2025.`)); return out; }
      if (I.english.test(t)) { const f = byH["guia-field-guide-to-the-birds-of-colombia"]; S.product = f.handle; out.push({ text: `¡Sí! La **Field Guide to the Birds of Colombia** · ${fmt(f.price)}, la misma guía en inglés.\n¿Es para ti o para un visitante?`, products: [f], chips: ["Para mí", "Para un visitante"] }); S.lastQ = "who"; return out; }
      if (I.invoice.test(t)) { out.push({ text: `Sí, factura electrónica a persona o empresa (NIT) 🧾 ¿Es para empresa?`, chips: ["Sí, para empresa", "No, personal"] }); return out; }
      if (I.store.test(t) && !I.shipping.test(t)) { out.push({ text: `${(B.store.list || [B.store.label]).map((x) => "📍 " + x).join("\n")}\n🕗 ${B.hours}\n¿En qué ciudad estás? Si no te queda cerca, te lo enviamos 🚚`, chips: ["Bogotá", "Cali", "Otra ciudad"] }); S.lastQ = "city"; return out; }
      if ((I.shipping.test(t) && !(I.price.test(t) && cur)) || (city && prevQ === "city")) {
        if (!S.city) { out.push({ text: `¡Enviamos a todo el país! A ciudades principales va gratis y llega en ${P.etaMain}; al resto, en ${P.etaOther} 🚚 ¿A qué ciudad sería?`, chips: Q.city.chips }); S.lastQ = "city"; return out; }
        const info = `${Ship()} 🚚`; S.lastQ = "closing";
        if (cur && S.recommended) { out.push({ text: `${info}\n${closeQ()}`, products: [cur], chips: close(cur) }); return out; }
        out.push(answerThenProbe(info)); return out;
      }
      if (I.payment.test(t) && !I.price.test(t)) { out.push({ text: `Tarjeta, PSE, Nequi, Bancolombia o Llave, cuotas o contra entrega 💳 ¿Cuál prefieres?`, chips: ["Contra entrega", "A cuotas", "Tarjeta o PSE"] }); return out; }
      if (I.binos.test(t)) {
        S.who = S.who || "yo"; S.use = "campo"; S.interest.push("binos");
        if (!S.level) { const a = ask("level"); out.push({ text: `¡Claro! 🔭 ${a.q}`, chips: a.chips }); return out; }
        if (!S.recommended || changed) { out.push(recommendMsg()); return out; }
        const h = S.level === "inicio" ? "binoculares-megrezo-10-42" : "binoculares-vortex-optics-triumph-hd-10-42";
        const p = byH[h]; S.product = h;
        out.push({ text: S.level === "inicio" ? `Para empezar, ${T1(p)} · ${fmt(p.price)}: 10×42 y soporte para celular.\n¿Ya tienes guía para identificar lo que veas?` : `${T1(p)} · ${fmt(p.price)}: óptica HD y garantía de por vida.\n¿Pajareas más en bosque o en espacios abiertos?`, products: [p], chips: S.level === "inicio" ? ["Aún no", "Sí, ya tengo"] : ["Bosque", "Espacios abiertos"] }); if (S.level === "inicio") S.lastQ = "hasGuide";
        return out;
      }
      if (I.price.test(t) && !cur && /(guia|guias|aves|libro|libros|mamifer)/.test(t)) { S.product = /mamifer/.test(t) ? "guia-ilustrada-de-los-mamiferos-de-colombia" : "guia-de-campo-aves-de-colombia"; return reply(raw); }
      if (I.price.test(t) && cur) {
        const g = gift(cur);
        const why = S.recommended && S.city ? "" : ask(I.shipping.test(t) && !S.city ? "city" : (nextQ() || "city"));
        out.push({ text: `${T1(cur)} · ${price(cur)}${g ? ` + ${g} de obsequio 🎁` : ""}, ${ship()}.\n${why ? why.q : closeQ()}`, products: [cur], chips: why ? why.chips : close(cur) });
        return out;
      }
      if (I.compare.test(t) && !prods[0]) {
        if (!S.catPref && !S.recommended) { S.lastQ = "kind"; out.push({ text: `¡Con mucho gusto${nm()}! 😊 Me encanta ayudarte a encontrar el indicado. En Ensifera tenemos guías de campo, libros de fotografía, binoculares y cartillas para niños 🐦\n¿Qué tipo de producto te llama más?`, chips: ["Guías de campo", "Libros de fotografía", "Binoculares", "Para niños"] }); return out; }
        const a = ask(nextQ() || "who"); out.push({ text: `¡Te ayudo! Más que la “mejor”, buscamos la indicada para ti. ${a.q}`, chips: a.chips }); return out;
      }
      if (budget) {
        S.budget = budget;
        // con el presupuesto se propone algo concreto que SÍ alcance (lo mejor dentro del monto)
        const pref = S.who === "regalo" ? ["mesa", "guias"] : S.who === "nino" ? ["ninos", "optica"] : ["guias", "mesa"];
        const pool = CAT.filter((p) => p.price <= budget && p.cat !== "optica" || (p.cat === "optica" && p.price <= budget && S.interest.includes("binos"))).sort((a, b) => b.price - a.price);
        const top = pref.map((c) => pool.find((p) => p.cat === c)).find(Boolean) || pool[0];
        if (top) { S.product = top.handle; S.userProduct = top.handle; }
        out.push(answerThenProbe(top ? `Con ${fmt(budget)} te alcanza para ${T1(top)} · ${fmt(top.price)} 👌` : `Con ${fmt(budget)} te recomiendo nuestras cartillas (${fmt(24800)}) o la libreta de campo 👌`, top ? [top] : undefined)); return out;
      }

      /* 5. mención de producto: 1 frase de valor + pregunta del porqué */
      if (prods[0]) {
        const p = prods[0];
        if (prods[1] && prods[1].handle !== p.handle && KB[p.handle] && KB[prods[1].handle]) {
          const q = prods[1];
          out.push({ text: `¡Dos joyas! ${T1(p)} (${fmt(p.price)}) y ${T1(q)} (${fmt(q.price)}); juntas tienen −${P.comboDiscount * 100}% en la segunda.\n¿Las dos son para ti o una es regalo?`, products: [p, q], chips: ["Las dos para mí", "Una es regalo"] });
          S.pendingCombo = [p.handle, q.handle]; S.lastQ = "who"; return out;
        }
        const avail = /(tienen|hay |manejan|venden|les queda|disponible)/.test(t);
        out.push(answerThenProbe(`${avail ? "¡Sí, la tenemos! ✅" : pick("p_open", ["¡Esa es de las favoritas!", "¡Buena elección!"])} ${T1(p)}: ${short(p)}.${avail ? ` Está en ${fmt(p.price)}.` : ""}`, [p]));
        captureNudge(out); return out;
      }

      /* 6. respuestas a la pregunta en curso */
      if (/(las dos para mi)/.test(t) && S.pendingCombo) { out.push({ text: `¡Gran combo! ¿Te las agrego juntas con el descuento?`, chips: ["Sí, agrégalas", "Primero una pregunta"] }); S.lastQ = "combo"; return out; }
      if (S.lastQ === "combo" && /si/.test(t) && S.pendingCombo) { out.push({ text: `¡Listo, combo en tu carrito! 🛒 ${S.city ? "¿Vamos a pagar?" : ask("city").q}`, action: { type: "combo", handles: S.pendingCombo }, chips: S.city ? ["Ir a pagar"] : Q.city.chips }); return out; }
      if (S.lastQ === "where" && /solo en los andes/.test(t)) { S.region = "andes"; S.where = "region"; }
      if (S.lastQ === "where" && /varias regiones/.test(t)) S.where = "pais";
      if (S.city && prevQ === "city") {
        S.lastQ = "closing";
        if (S.recommended) { const p = byH[S.recommended]; out.push({ text: `¡Listo! ${Ship()} 🚚\n${closeQ()}`, products: [p], chips: close(p) }); return out; }
        out.push(answerThenProbe(`${Ship()} 🚚`)); return out;
      }
      if (I.thanks.test(t) && !changed && (prevQ === "closing" || prevQ === "city") && S.recommended && S.product) { const p = byH[S.product]; out.push({ text: `¡Con gusto${nm()}! 💚 ${S.city ? closeQ() : "¿A qué ciudad te la enviamos?"}`, chips: S.city ? close(p) : Q.city.chips }); return out; }
      if (I.thanks.test(t) && !changed) { out.push({ text: pick("thx", [`¡Con gusto${nm()}! ¿Te quedó alguna duda?`, `¡A ti! 💚 ¿Te guardo esto y te escribo por WhatsApp?`]), chips: ["¿Cómo es por dentro?", "Te dejo mi número", "Todo claro"] }); return out; }
      if (ready() && !S.recommended) { out.push(recommendMsg()); captureNudge(out); return out; }
      if (ready() && S.recommended && changed) {
        const r2 = decide();
        if (r2.p && r2.p.handle === S.recommended) { const p = byH[S.recommended]; S.lastQ = S.city ? "closing" : "city"; out.push({ text: `${pick("same", ["¡Con eso confirmo que vas bien!", "¡Perfecto, sigue siendo la indicada!"])} 🙌 ${S.city ? closeQ() : "¿A qué ciudad te la enviamos?"}`, products: [p], chips: S.city ? close(p) : Q.city.chips }); return out; }
        out.push(recommendMsg(pick("rec2", ["Entonces mejor te recomiendo", "Con eso, iría por"]))); return out;
      }
      const k = nextQ();
      if (k && (changed || S._slotHit) && (S.who || S.use || S.likes || S.level)) { const a = ask(k); out.push({ text: `${pick("ack", ["¡Entiendo!", "¡Perfecto!", "¡Qué bien!", "Listo."])} ${a.q}`, chips: a.chips }); return out; }

      /* 7. cortesía y cierre de conversaciones que se apagan */
      if (I.greet.test(t)) {
        if (S.greeted) { S.lastQ = null; out.push({ text: `${hello(t)}${nm()}! 😊 Cuéntame, ¿en qué te puedo ayudar?`, chips: S.product ? ["¿Cuánto vale con envío?", "¿Cómo es por dentro?", "Ayúdame a elegir"] : ["Busco un regalo", "Precios y envíos", "Ayúdame a elegir"] }); return out; }
        out.push(...welcome({}, t)); return out;
      }
      if (nameM && S.name) { const a = ask(nextQ() || "who"); out.push({ text: `¡Mucho gusto${S.greeted ? ", " + S.name : ""}! ${a.q}`, chips: a.chips }); return out; }
      if (I.no.test(t)) { out.push({ text: `¡Sin problema! ¿Te ayudo con envíos, pagos o comparar?`, chips: ["Envíos", "Pagos", "Comparar"] }); return out; }
      const a = resume() || ask(nextQ() || "who");
      if (changed && k) { const a2 = ask(k); out.push({ text: `${pick("ack2", ["¡Anotado! 🙌", "¡Perfecto, eso me ayuda! 🙌"])} ${a2.q}`, chips: a2.chips }); return out; }
      // Último recurso: NUNCA obviar lo que dijo. Si es una pregunta que no sé responder, lo digo con honestidad
      // y la dejo anotada para un asesor; si es un comentario, lo reconozco. Y sigo validando su necesidad.
      if (city) { out.push({ text: a.q, chips: a.chips }); return out; }
      const isQ0 = !S._slotHit && (/[?¿]/.test(raw) || /^(que|como|cuando|donde|por que|porque|cual|cuales|quien|quienes|cuanto|cuantos|tienen|hay|puedo|se puede|hacen|venden|es|son|manejan|aceptan|me la|me lo|la |lo |y si)\b/.test(t));
      if (!isQ0 && S.recommended && S.product && byH[S.product]) { S.lastQ = S.city ? "closing" : "city"; out.push({ text: `¡Perfecto! 🙌 ${S.city ? closeQ() : "¿A qué ciudad te la enviamos?"}`, chips: S.city ? close(byH[S.product]) : Q.city.chips }); return out; }
      const isQ = !S._slotHit && (/[?¿]/.test(raw) || /^(que|como|cuando|donde|por que|porque|cual|cuales|quien|quienes|cuanto|cuantos|tienen|hay|puedo|se puede|hacen|venden|es|son|manejan|aceptan)\b/.test(t));
      const snippet = raw.trim().replace(/[¿?¡!.]+/g, "").slice(0, 40).trim();
      if (isQ) { S.pendingQuestion = raw.trim(); out.push({ text: `¡Buena pregunta! 🙂 Sobre “${snippet}” te responde mejor un asesor del equipo; ya se la dejo anotada.\n${a.q}`, chips: [...a.chips.slice(0, 2), "Hablar con un asesor"] }); return out; }
      out.push({ text: `${S._emp ? "" : S.prevUser === t ? "¡Me queda claro! 🙌" : pick("fb", ["Gracias por contarme 🙂", "Te entiendo 🙂", "¡Qué bien que me lo cuentes! 🙂"])} ${/^Y retomando/.test(a.q) ? a.q : "Para orientarte mejor: " + low(a.q)}`, chips: [...a.chips.slice(0, 2), "Hablar con un asesor"] });
      return out;
    }
    /** Envoltorio: antepone el reconocimiento empático y deja máx. 2 burbujas cortas. */
    function replyAll(r) {
      S._emp = null;
      let out = reply(r).flat().filter((m) => m && m.text);
      if (out.length > 2) { const last = out[out.length - 1]; out = [out[0], { ...last, text: out.slice(1).map((m) => m.text).join("\n"), products: last.products || out[1].products }]; }
      if (S._emp && out[0] && out[0].cta !== "wa" && S.lang !== "en") {
        const m = out[0], e = S._emp;
        if (/^¡Hola/.test(m.text)) m.text = m.text.replace(/\n/, "\n" + e + " ");
        else m.text = e + " " + m.text.replace(/^(¡(Entiendo|Perfecto|Qué bien|Listo|Claro|Excelente elección)[^!]*!|Listo\.|Te entiendo[^.]*\.)\s*/, "");
      }
      S._emp = null;
      // Cordialidad: el primer mensaje SIEMPRE saluda. Orgánico → saludo completo con presentación;
      // pauta → saludo breve y directo (el cliente ya sabe a quién le escribe).
      if (!S.greeted && out[0] && S.lang !== "en") {
        const m = out[0], tn = norm(r);
        if (!/^(¡?hola|¡buen|¡buenas|hi\b)/i.test(m.text) && m.cta === "wa") m.text = `${hello(tn)}${nm()}! Soy Ensi, de Ensifera Editores. ${m.text}`; // queja o relevo: saludo sobrio
        else if (!/^(¡?hola|¡buen|¡buenas|hi\b)/i.test(m.text)) {
          if (S.entry === "ad") m.text = `${hello(tn)}${nm()}! ${/😊/.test(m.text) ? "" : "😊 "}${m.text}`;
          else {
            const g = `${hello(tn)}${nm()}! 😊 Gracias por escribir${channel === "whatsapp" ? " a Ensifera Editores" : "nos"}, soy Ensi 🐦`;
            if ((g + m.text).length <= 230) m.text = `${g}\n${m.text}`;
            else if (out.length === 1) out.unshift({ text: g });        // saludo en su propia burbuja
            else m.text = `${hello(tn)}${nm()}! 😊 ${m.text}`;          // ya hay 2 burbujas: saludo breve
          }
        }
      }
      S.greeted = true;
      // La ciudad que el cliente mencionó se reconoce siempre (aunque haya preguntado otra cosa)
      if (S._cityNew && out[0] && out[0].cta !== "wa" && S.lang !== "en" && !out.some((m) => norm(m.text).includes(norm(cityN())))) {
        const ack = isMain(S.city) ? `¡Qué bien, ${cityN()}! Allá el envío es gratis 🚚` : `¡Qué bien, ${cityN()}! Allá te llega en ${P.etaOther} 🚚`;
        const m = out[0], orig = m.text;
        // un "¡Entiendo!"/"¡Perfecto!" genérico se reemplaza por el reconocimiento de la ciudad
        if (/^(¡(Entiendo|Perfecto|Qué bien|Genial|Listo)!|Listo\.)\s/.test(m.text)) m.text = m.text.replace(/^(¡(Entiendo|Perfecto|Qué bien|Genial|Listo)!|Listo\.)/, ack);
        else { const g = m.text.match(/^(¡[^!¿]*!\s*(?:😊|👋)?)(?:\s|$)/); m.text = g && /hola|buen/i.test(g[1]) ? m.text.replace(g[1], g[1] + " " + ack) : ack + " " + m.text; }
        if (m.text.length > 235) {
          if (out.length === 1) { m.text = orig; out.unshift({ text: ack }); }            // reconocimiento en su propia burbuja
          else { m.text = orig; out[1].text = out[1].text.length + ack.length < 230 ? `${ack}\n${out[1].text}` : out[1].text; }
        }
      }
      S._cityNew = null;
      // Nunca repetir textual el mensaje anterior: se reformula con naturalidad
      out = out.map((m) => ((m.text = m.text.replace(/\n{2,}/g, "\n")), m));
      const joined = out.map((m) => m.text).join("\n");
      if (joined === S.lastOut) {
        if (out.some((m) => m.cta === "wa")) out = [{ text: `Ya le dejé tu caso a un asesor 🙌 Te escribe en horario (${B.hours.split(" · ")[0]}). Mientras tanto, ¿te ayudo con algo más?`, chips: ["Sí, sigamos", "Espero al asesor"], cta: "wa" }];
        else out[0].text = pick("rep", ["Cuando quieras 😊 ", "Sin afán 🙂 ", "Aquí sigo 😊 "]) + out[0].text.replace(/^(¡[^!]*!|[^\wáéíóúñ¿¡*]+)\s*/u, "").replace(/^[^\wáéíóúñ¿¡*]+\s*/u, "");
      }
      S.lastOut = out.map((m) => m.text).join("\n");
      S.lastChips = (out[out.length - 1] || {}).chips || S.lastChips;
      S.shown = [...new Set([...(S.shown || []), ...out.flatMap((m) => (m.products || []).filter(Boolean).map((p) => p.handle))])].slice(-20);
      return out;
    }

    /* ---- Seguimiento si el cliente no responde (10 min · 30 min · 1 h) ----
       Cada uno aporta algo nuevo (dato, prueba social, fecha límite); nunca "¿sigues ahí?". */
    function followUp(level) {
      if (S.handoff || level < 1 || level > 3) return null;
      if (S.lang === "en") { const en = ["Any questions about the Field Guide? I'm here to help 🐦", "Just so you know: we ship all over Colombia, or you can pick it up in Cali or Bogotá 🚚 Where should we send it?", "I'll keep this saved for you 💚 Would you like an advisor to message you on WhatsApp?"][level - 1]; S.fu = level; S.lastOut = en; return [{ text: en, chips: level === 3 ? ["Talk to an advisor", "Thanks"] : ["Shipping", "Talk to an advisor"] }]; }
      const p = S.product && byH[S.product], g = gift(p), now = new Date();
      const xmas = now.getMonth() === 11 && now.getDate() < 18;
      let m;
      if (level === 1) {
        if (S.linkSent) m = { text: `¿Pudiste completar el pago${nm()}? 😊 Si tuviste cualquier inconveniente, te ayudo en un minuto.`, chips: ["Ya pagué", "Tuve un problema", "Prefiero contra entrega"] };
        else if (S.checkout || S.cartAdded) m = { text: `Tu carrito quedó guardado 🛒 ¿Te ayudo a terminar la compra? Son 3 pasos y ves el envío exacto antes de pagar.`, chips: ["Ir a pagar", "Tengo otra pregunta"] };
        else if (S.pendingUpsell && byH[S.pendingUpsell]) m = { text: `${nm() ? S.name + ", te" : "Te"} cuento que ${T1(byH[S.pendingUpsell])} sigue con el descuento de combo 🙌 ¿Te lo sumo o lo dejamos así?`, chips: ["Sí, súmalo", "Así está bien"] };
        else if (p && S.recommended) m = { text: `Un dato por si te sirve 🙂 ${T1(p)} ${g ? `va con ${g} de obsequio 🎁` : "tiene envío gratis a ciudades principales 🚚"}. ${S.city ? closeQ() : "¿A qué ciudad te la enviaríamos?"}`, chips: S.city ? close(p) : Q.city.chips };
        else {
          // retomar justo donde quedó: la pregunta pendiente (no una genérica) + un dato que sume
          const k = S.lastQ && Q[S.lastQ] ? S.lastQ : nextQ(); const a = k ? ask(k) : null;
          const tip = S.who === "regalo" ? `${S.rel ? "Para " + S.rel + ", te" : "Te"} cuento que va con tarjeta y sin precio en el paquete 🎁` : p ? `Por si te sirve: ${T1(p)}, ${short(p)} 🙂` : "Sin afán 😊";
          m = a ? { text: `${tip}\nCuando puedas me cuentas: ${low(a.q)}`, chips: a.chips } : { text: `${tip}\n¿Te ayudo con algo más?`, chips: ["Busco un regalo", "Precios y envíos", "Ayúdame a elegir"] };
        }
      } else if (level === 2) {
        const rv = (window.REVIEWS || []).map((r) => String(r.text).split(/(?<=[.!])\s/)[0]).filter((x) => x.length > 30 && x.length < 130);
        const q = rv.length ? rv[(S.used.fu_rev = (S.used.fu_rev || 0) + 1) % rv.length] : "";
        const intent = S.recommended || S.offered.length;
        m = { text: `Te comparto lo que dicen de nosotros en Google (4,9★): “${q}” 💚\n${intent ? "¿Te ayudo a terminar tu pedido?" : "¿Te ayudo a elegir el ideal?"}`, chips: intent && p ? (S.city ? close(p) : Q.city.chips) : Q.who.chips };
      } else {
        m = { text: `${xmas ? "Un último dato: pidiendo antes del 18 de diciembre llega para Navidad 🎄" : "Te dejo guardado lo que vimos 💚"} ${channel === "web" ? "¿Prefieres que un asesor te escriba por WhatsApp?" : "Cuando quieras retomamos, aquí estaré."}`, chips: channel === "web" ? ["Sí, por WhatsApp", "Retomemos"] : ["Retomemos", "Gracias"] };
      }
      S.fu = level; S.lastOut = m.text;
      return [m];
    }
    return { reply: replyAll, welcome, followUp, state: S, channel };
  }
  window.ENSI_ENGINE = createEngine;
  if (window.ENSI_NO_WIDGET) return; // p. ej. crm.html usa solo el motor

  /* =======================================================================
     WIDGET (tienda web)
     ======================================================================= */
  const root = document.createElement("div");
  root.innerHTML = `
    <div class="ensi-hello" id="ensiHello" hidden><button class="ensi-x" aria-label="Cerrar">×</button><span id="ensiHelloText">¿Te ayudo a elegir el libro ideal? 🐦</span></div>
    <button class="ensi-fab" id="ensiFab" aria-label="Abrir asistente Ensi"><span class="ensi-ava"><svg viewBox="0 0 64 40"><use href="#i-bird"/></svg></span><span class="ensi-dot"></span></button>
    <section class="ensi" id="ensi" aria-label="Asistente Ensi" aria-hidden="true">
      <header class="ensi-h"><span class="ensi-ava sm"><svg viewBox="0 0 64 40"><use href="#i-bird"/></svg></span><div><b>Ensi · Asesor de Ensifera</b><small><i></i> Responde al instante · asesores ${B.hours.split(" · ")[0]}</small></div><button class="ensi-close" id="ensiClose" aria-label="Cerrar">×</button></header>
      <div class="ensi-body" id="ensiBody" aria-live="polite"></div>
      <div class="ensi-chips" id="ensiChips"></div>
      <form class="ensi-f" id="ensiForm"><input id="ensiIn" autocomplete="off" placeholder="Escribe tu pregunta…" aria-label="Mensaje"><button aria-label="Enviar"><svg class="icon"><use href="#i-send"/></svg></button></form>
      <button class="ensi-wa" id="ensiWa"><svg class="icon"><use href="#i-wa"/></svg> Prefiero hablar con un asesor por WhatsApp</button>
    </section>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  // Web desde pauta (fbclid/UTM pagada) → saludo directo; directo/orgánico → bienvenida cordial.
  const src = (window.ENS_TRACK && window.ENS_TRACK.source) || {};
  const paid = !!(src.fbclid || /paid|cpc|ads/.test(src.utm_medium || ""));
  const engine = createEngine({ channel: "web", entry: paid ? "ad" : "organic", state: JSON.parse(sessionStorage.getItem("ens_bot_state") || "null") || {} });
  let log = JSON.parse(sessionStorage.getItem("ens_chat_v1") || "[]");
  let ctx = {}, opened = false, started = false;
  const md = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])).replace(/~~(.+?)~~/g, "<s>$1</s>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
  const S = () => window.ENS_STORE;

  function persist() { sessionStorage.setItem("ens_chat_v1", JSON.stringify(log.slice(-60))); sessionStorage.setItem("ens_bot_state", JSON.stringify(engine.state)); localStorage.setItem("ens_chat_v1", JSON.stringify(log.slice(-60))); }
  function renderMsg(m, animate) {
    const body = $("#ensiBody");
    const el = document.createElement("div");
    el.className = "ensi-m " + (m.from === "user" ? "u" : "b") + (animate ? " pop" : "");
    let html = `<div class="ensi-bub">${md(m.text)}</div>`;
    if (m.products && m.products.length) html += `<div class="ensi-prods">${m.products.filter(Boolean).map((p) => `<div class="ensi-p"><img src="assets/img/p/${p.handle}-0-s.webp" alt="" loading="lazy"><div><b>${p.title}</b><span>${fmt(p.price)}</span><div class="ensi-pa"><button data-badd="${p.handle}">Agregar</button><a href="#/p/${p.handle}">Ver</a></div></div></div>`).join("")}</div>`;
    if (m.cta === "wa") html += `<button class="ensi-wa inline" data-bwa>${'<svg class="icon"><use href="#i-wa"/></svg>'} Abrir WhatsApp con un asesor</button>`;
    el.innerHTML = html;
    body.appendChild(el);
    body.scrollTop = body.scrollHeight;
  }
  function setChips(ch) { $("#ensiChips").innerHTML = (ch || []).map((c) => `<button>${c}</button>`).join(""); }
  /* Seguimiento si el cliente no responde: 10 min, 30 min y 1 h después del último mensaje de Ensi.
     Se cancela apenas el cliente escribe. Para demostrarlo rápido: ?fu=rapido (10 s, 30 s, 60 s). */
  const FU_MS = /[?&]fu=rapido/.test(location.search) ? [10e3, 30e3, 60e3] : [10 * 60e3, 30 * 60e3, 60 * 60e3];
  let fuTimers = [];
  function clearFollowUps() { fuTimers.forEach(clearTimeout); fuTimers = []; }
  function scheduleFollowUps(from = Date.now()) {
    clearFollowUps();
    if (!log.some((m) => m.from === "user")) return; // solo si el cliente ya conversó
    sessionStorage.setItem("ens_fu_at", String(from));
    FU_MS.forEach((ms, i) => {
      if ((engine.state.fu || 0) > i) return;           // ese seguimiento ya se envió
      fuTimers.push(setTimeout(async () => {
        const fu = engine.followUp(i + 1); if (!fu) return;
        await botSay(fu, true);
        window.ENS_TRACK && window.ENS_TRACK.ev("chat_followup", { level: i + 1, after_min: ms / 60e3 });
        if (!$("#ensi").classList.contains("on")) { // chat cerrado: aviso en la burbuja flotante
          const tx = fu[0].text.replace(/\*\*/g, "").split("\n")[0];
          $("#ensiHelloText").textContent = tx.length > 90 ? tx.slice(0, 88) + "…" : tx; $("#ensiHello").hidden = false;
        }
      }, Math.max(2000, ms - (Date.now() - from))));
    });
  }
  async function botSay(msgs, isFollowUp) {
    for (const m of msgs) {
      const typing = document.createElement("div"); typing.className = "ensi-m b"; typing.innerHTML = `<div class="ensi-bub typing"><i></i><i></i><i></i></div>`;
      $("#ensiBody").appendChild(typing); $("#ensiBody").scrollTop = 1e6;
      await new Promise((r) => setTimeout(r, Math.min(1500, 450 + m.text.length * 6)));
      typing.remove();
      const rec = { from: "bot", text: m.text, products: (m.products || []).filter(Boolean).map((p) => ({ handle: p.handle, title: p.title, price: p.price })), cta: m.cta, t: Date.now() };
      log.push(rec); renderMsg(rec, true); setChips(m.chips);
      if (m.action) runAction(m.action);
    }
    persist();
    if (!isFollowUp) scheduleFollowUps();
  }
  function runAction(a) {
    const st = S(); if (!st) return;
    if (a.type === "add") st.addToCart(a.handle, 1, { silent: true });
    if (a.type === "combo") a.handles.forEach((h, i) => st.addToCart(h, 1, { combo: i > 0, silent: true }));
    if (a.type === "checkout") { if (a.handle && !st.cart.some((l) => l.h === a.handle)) st.addToCart(a.handle, 1, { silent: true }); setTimeout(() => { close(); location.hash = "#/checkout"; }, 900); }
  }
  async function llm(text) {
    const res = await fetch(window.ENSI_LLM_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: log.slice(-16).map((m) => ({ role: m.from === "user" ? "user" : "assistant", content: m.text })).concat([{ role: "user", content: text }]), context: { page: location.hash, cart: S() && S().cart, state: engine.state } }) });
    if (!res.ok) throw new Error("llm");
    const j = await res.json();
    return [{ text: j.text, chips: j.chips, products: (j.products || []).map((h) => byH[h]).filter(Boolean) }];
  }
  async function userSay(text) {
    text = text.trim(); if (!text) return;
    clearFollowUps(); sessionStorage.removeItem("ens_fu_at");
    const rec = { from: "user", text, t: Date.now() }; log.push(rec); renderMsg(rec, true); setChips([]);
    window.ENS_TRACK && window.ENS_TRACK.ev("chat_msg", { text: text.slice(0, 120) });
    if (!started) { started = true; window.ENS_TRACK && window.ENS_TRACK.ev("chat_start", {}); }
    let out;
    if (window.ENSI_LLM_ENDPOINT) { try { out = await llm(text); } catch (e) { out = engine.reply(text); } }
    else out = engine.reply(text);
    await botSay(out);
  }
  function open(c) {
    $("#ensi").classList.add("on"); $("#ensi").setAttribute("aria-hidden", "false"); $("#ensiHello").hidden = true; $("#ensiFab").classList.add("hide");
    document.body.classList.add("ensi-open");
    if (typeof c === "string" && c.startsWith("product:")) ctx.product = c.slice(8);
    else if (c && window.PERSONAS.some((p) => p.id === c)) ctx.persona = c;
    else if (c === "binoculares") ctx = "binoculares";
    // abrir desde la burbuja estando en una ficha: Ensi ya sabe qué producto mira
    if (!c && typeof ctx === "object" && !ctx.product) { const m = location.hash.match(/^#\/p\/([^/?]+)/); if (m && byH[m[1]]) ctx.product = m[1]; }
    if (!opened) {
      opened = true;
      if (log.length) { $("#ensiBody").innerHTML = ""; log.forEach((m) => renderMsg(m, false)); }
      else botSay(engine.welcome(ctx));
    } else if (c) botSay(engine.welcome(ctx));
    setTimeout(() => $("#ensiIn").focus(), 300);
    window.ENS_TRACK && window.ENS_TRACK.ev("chat_open", { ctx: typeof ctx === "string" ? ctx : JSON.stringify(ctx) });
  }
  function close() { $("#ensi").classList.remove("on"); $("#ensi").setAttribute("aria-hidden", "true"); $("#ensiFab").classList.remove("hide"); document.body.classList.remove("ensi-open"); }

  $("#ensiFab").onclick = () => open();
  { const fuAt = +sessionStorage.getItem("ens_fu_at"); if (fuAt) scheduleFollowUps(fuAt); } // retoma los seguimientos si recargó la página
  $("#ensiClose").onclick = close;
  $("#ensiForm").onsubmit = (e) => { e.preventDefault(); const v = $("#ensiIn").value; $("#ensiIn").value = ""; userSay(v); };
  $("#ensiChips").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; userSay(b.textContent); };
  root.addEventListener("click", (e) => {
    const a = e.target.closest("[data-badd]"); if (a) { S().addToCart(a.dataset.badd, 1, { silent: true }); engine.state.product = a.dataset.badd; a.textContent = "✓ Agregado"; S().toast("🛒 Agregado al carrito"); return; }
    if (e.target.closest("[data-bwa]") || e.target.closest("#ensiWa")) { const last = log.filter((m) => m.from === "user").slice(-1)[0]; S().waHandoff("Hola, vengo del chat de la web" + (last ? `. Mi pregunta: “${last.text}”` : "") + "."); }
    if (e.target.closest(".ensi-p a")) close();
  });
  $(".ensi-x").onclick = (e) => { e.stopPropagation(); $("#ensiHello").hidden = true; sessionStorage.setItem("ens_hello", 1); };
  $("#ensiHello").onclick = () => open();
  // saludo proactivo contextual
  // se oculta sola a los 9 s (sigue disponible en el botón de Ensi) para no tapar contenido
  // en móvil, una etiqueta corta junto al botón (no tapa botones de la página)
  const helloShort = () => { if (innerWidth < 860) $("#ensiHelloText").textContent = "¿Te ayudo? 🐦"; };
  const hello = () => { if (!opened && !sessionStorage.getItem("ens_hello")) { helloShort(); $("#ensiHello").hidden = false; clearTimeout(hello.t); hello.t = setTimeout(() => { if (!opened) $("#ensiHello").hidden = true; }, 9000); } };
  const onS = () => { if (scrollY > innerHeight * 0.8) { removeEventListener("scroll", onS); setTimeout(hello, 1200); } };
  addEventListener("scroll", onS, { passive: true });
  setTimeout(hello, 20000);

  window.ENSI = {
    open, close, createEngine,
    setContext(o) { Object.assign(ctx, o); },
    nudge(h) {
      if (opened || sessionStorage.getItem("ens_nudge_" + h)) return;
      sessionStorage.setItem("ens_nudge_" + h, 1);
      const p = byH[h];
      $("#ensiHelloText").textContent = `¿Dudas con “${p.title.length > 34 ? p.title.slice(0, 32) + "…" : p.title}”? Te respondo en segundos 🐦`; helloShort();
      $("#ensiHello").hidden = false; ctx = { product: h };
    },
  };
})();
