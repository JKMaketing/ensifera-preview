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
    complaint: /\b(no (me )?ha llegado|reclamo|queja|mal estado|llego (roto|dañado|danado)|estafa|me robaron|devolver mi dinero|pesimo)\b/,
    human: /\b(asesor|asesora|humano|una persona|alguien real|hablar con alguien|llamar|llamada|whatsapp|wasap|wpp)\b/,
    buy: /\b(lo quiero|la quiero|los quiero|me lo llevo|me la llevo|quiero comprar|quiero pedir|como (compro|pago|hago el pedido)|hacer el pedido|comprar(lo|la)?|listo,? (lo|la) compro|ordenar|separar|apartar)\b/,
    later: /\b(lo (voy a )?pens|la (voy a )?pens|dejame pensar|despues|luego|mas adelante|otro dia|no estoy segur|consultar(lo)? con|le pregunto a|cuando me paguen|quincena|ahorita no|por ahora no)\b/,
    expensive: /\b(caro|cara|costos|muy alto|mucha plata|no me alcanza|presupuesto|economic|barat|descuento|promo|rebaja|oferta|precio especial|cupon)\b/,
    trust: /\b(confiable|es seguro|seguridad|fraude|es real|son reales|confiar|confio|garantia|devoluci|cambio|si llega|me llega)\b/,
    app: /\b(app|aplicacion|merlin|ebird|celular|google lens|inaturalist|internet|digital|pdf)\b/,
    updated: /\b(actualizad|edicion|nueva version|taxonomia|ultima|vieja|reciente)\b/,
    english: /\b(ingles|english|extranjer|gringo|turista)\b/,
    invoice: /\b(factura|nit|empresa|rut|cuenta de cobro)\b/,
    wholesale: /\b(por mayor|al mayor|mayorista|colegio|universidad|institucion|biblioteca publica|distribuidor|libreria|varias unidades|cantidad)\b/,
    tours: /\b(tour|tours|excursion|salida guiada|avistamiento guiado|guia turistico)\b/,
    store: /\b(punto de venta|punto fisico|en fisico|donde (puedo )?(comprar|conseguir)|tienda fisica|tienda|direccion|donde (estan|quedan|queda)|ubicad|visitar|horario|abren|cierran|local)\b/,
    shipping: /\b(envio|envios|enviar|envian|domicilio|llega|llegan|demora|tarda|dias|despach|transportadora|a mi casa|recoger)\b/,
    payment: /\b(pago|pagar|tarjeta|credito|debito|pse|nequi|daviplata|contra ?entrega|efectivo|cuotas|addi|transferencia|bancolombia|consignar)\b/,
    price: /\b(precio|cuanto (vale|cuesta|es|sale|tiene)|valor|costo|vale|cuestan|valen)\b/,
    gift: /\b(regalo|regalar|obsequio|cumple|navidad|aniversario|papa|mama|padre|madre|esposo|esposa|novio|novia|amigo|amiga|grado|sorpresa|abuelo|abuela|jefe)\b/,
    kids: /\b(nino|nina|ninos|hijo|hija|sobrin|infantil|colorear|pequeno|chiquito|escolar)\b/,
    decor: /\b(sala|decorar|decoracion|biblioteca|mesa de centro|lujo|exhibir|bonito|hermoso|fotograf)\b/,
    field: /\b(pajarear|pajareo|avistamiento|identificar|campo|salida|birding|birdwatch|observar aves|aviturismo|mochila)\b/,
    science: /\b(biolog|estudiante|docente|profesor|investig|tesis|monitoreo|ecolog|universidad)\b/,
    binos: /\b(binocular|binoculares|prismatico|vortex|bushnell|aumento|10x42|8x42|optica|telescopio|camara trampa)\b/,
    compare: /\b(diferencia|cual es mejor|comparar|vs|versus|cual me recomiendas|cual elijo|no se cual)\b/,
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
      const words = norm(p.title).split(" ").filter((w) => w.length > 4 && !["guia", "colombia", "colombiana", "colombiano", "binoculares", "cartilla", "colorear", "libro", "libros", "campo", "pajarear", "notas", "field", "guide", "birds", "ilustrada", "regional"].includes(w));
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
    const S = Object.assign({ who: null, use: null, level: null, where: null, likes: null, age: null, interest: [], product: null, name: null, city: null, budget: null, turns: 0, used: {}, objections: [], phoneAsked: false, phone: null, lastQ: null, recommended: null, pendingCombo: null }, opts.state || {});
    const pick = (key, arr) => { const u = (S.used[key] = S.used[key] || 0); S.used[key]++; return arr[u % arr.length]; };
    const nm = () => (S.name ? `, ${S.name}` : "");
    const P = window.POLICY;
    const T1 = (p) => p && `**${p.title}**`;
    const price = (p) => `${fmt(p.price)}${p.compare ? ` (antes ${fmt(p.compare)})` : ""}`;
    const gift = (p) => (p && window.GIFTS && window.GIFTS[p.handle] ? window.GIFTS[p.handle].toLowerCase() : "");
    const ship = () => (S.city ? (isMain(S.city) ? `a ${S.city} el envío va gratis y llega en ${P.etaMain}` : `a ${S.city} el envío cuesta ${fmt(P.otherCityFee)} y llega en ${P.etaOther}`) : "el envío es gratis a ciudades principales");
    const close = (p) => (channel === "web" ? ["Agregarla al carrito", "¿Cómo es por dentro?", "Tengo otra pregunta"] : ["Envíame el link de pago", "¿Cómo es por dentro?", "Tengo otra pregunta"]);
    const ACC = { papa: "papá", mama: "mamá" };
    const low = (q) => q.replace(/^(¿?)(.)/, (m, a, b) => a + b.toLowerCase());

    /* ---- preguntas de descubrimiento (una a la vez, con variaciones) ---- */
    const Q = {
      who: { a: ["¿Es para ti o es para alguien más? 😊", "Cuéntame, ¿la buscas para ti o para regalar?", "¿Es para tu uso o es un detalle para alguien?"], chips: ["Es para mí", "Es un regalo", "Para un niño"] },
      use: { a: ["¿La vas a llevar a salidas de campo o es más para consultar y disfrutar en casa?", "¿La imaginas en la mochila, en el campo, o más en tu biblioteca?"], chips: ["Para salir a campo", "Para la casa", "Para estudiar/enseñar"] },
      level: { a: ["¿Ya pajareas o estás empezando?", "¿Llevas tiempo pajareando o apenas te estás antojando? 🐦"], chips: ["Estoy empezando", "Ya pajareo", "Soy guía/profesional"] },
      where: { a: ["¿Por qué zona sueles salir, o a dónde vas a viajar?", "¿Dónde pajareas más: cerca de tu ciudad o en otra región?"], chips: ["Cerca de mi ciudad", "Voy a viajar", "Por todo el país"] },
      likes: { a: ["¿Y qué disfruta más esa persona: salir al campo o tener un libro hermoso para hojear en casa?", "Para acertar: ¿es de las que sale a caminar y observar, o de las que disfruta un buen libro en la sala?"], chips: ["Sale al campo", "Le gustan los libros bonitos", "Ama los animales en general"] },
      age: { a: ["¿Qué edad tiene? Así te digo qué le va a enganchar más.", "¿Cuántos años tiene el peque?"], chips: ["Menos de 7", "7 a 12", "Más de 12"] },
      city: { a: ["¿Desde qué ciudad nos escribes? Así te confirmo envío y fecha de entrega 😊", "¿A qué ciudad te lo enviaríamos?"], chips: ["Bogotá", "Medellín", "Cali", "Otra ciudad"] },
    };
    function nextQ() {
      const order = S.who === "regalo" ? ["likes", "city"] : S.who === "nino" ? ["age", "city"] : S.who === "yo" ? ["use", S.use === "campo" ? "level" : null, S.use === "campo" ? "where" : null, "city"] : ["who"];
      const k = order.filter(Boolean).find((k) => !S[k === "use" ? "use" : k]);
      return k || null;
    }
    function ask(k) { if (!k) return null; S.lastQ = k; return { q: pick("q_" + k, Q[k].a), chips: Q[k].chips }; }
    const ready = () => (S.who === "regalo" && S.likes) || (S.who === "nino" && S.age) || (S.who === "yo" && S.use && (S.use !== "campo" || S.level)) || S.who === "ciencia";

    /* ---- interpretar respuestas cortas según lo último que preguntamos ---- */
    function readSlots(t, raw) {
      if (/\b(para mi|es para mi|mio|mia|yo mismo|yo misma|personal)\b/.test(t)) S.who = S.who || "yo";
      if (I.gift.test(t) || /\bpara (mi|un|una) (amig|herman|prim|ti[oa]|suegr|novi|espos|jef|profe|compañer|papa|mama|abuel|cunad)/.test(t)) S.who = "regalo";
      if (I.kids.test(t)) S.who = /para mi hij|mi hij|sobrin|nino|nina|niño|peque/.test(t) ? "nino" : S.who;
      if (I.science.test(t)) { S.who = S.who || "ciencia"; S.use = S.use || "estudio"; }
      if (I.field.test(t) || /sale al campo|salir a campo|mochila|caminar/.test(t)) { if (S.who === "regalo") S.likes = "campo"; else { S.use = "campo"; S.who = S.who || "yo"; } }
      if (/(para la casa|en casa|sala|biblioteca|libros bonitos|hojear|decorar|exhibir|coleccion)/.test(t)) { if (S.who === "regalo") S.likes = "casa"; else { S.use = "casa"; S.who = S.who || "yo"; } }
      if (/ama los animales|animales en general|mamifer/.test(t)) { S.interest.push("mamiferos"); if (S.who === "regalo") S.likes = S.likes || "animales"; }
      if (/(empezando|empiezo|principiante|nuevo|nueva|apenas|antojando|no se nada|primera vez)/.test(t)) S.level = "inicio";
      if (/(ya pajareo|llevo|experiencia|hace (años|tiempo)|profesional|guia de aves|soy guia|ornitolog)/.test(t)) S.level = "experto";
      const age = t.match(/\b(\d{1,2})\s*(anos|ano|añitos)?\b/);
      if (age && (S.lastQ === "age" || age[2])) S.age = +age[1];
      if (/menos de 7/.test(t)) S.age = 5; if (/7 a 12/.test(t)) S.age = 9; if (/mas de 12/.test(t)) S.age = 13;
      if (/(cerca de mi ciudad|por aca|alrededores)/.test(t)) S.where = "local";
      if (/(por todo el pais|varias regiones|todo colombia|viajo mucho)/.test(t)) S.where = "pais";
      if (/(voy a viajar|de viaje|viaje)/.test(t)) S.where = S.where || "viaje";
      if (/aves/.test(t)) S.interest.push("aves"); if (/mariposa/.test(t)) S.interest.push("mariposas");
      if (S.lastQ === "who" && /^(yo|mia|mio|para mi)$/.test(t)) S.who = "yo";
    }

    /* ---- recomendación con porqué + tip ---- */
    function decide() {
      const R = (h, why, tip, extra) => ({ p: byH[h], why, tip, extra: (extra || []).map((x) => byH[x]).filter(Boolean) });
      const up = S.userProduct && byH[S.userProduct];
      if (up) {
        const k = KB[up.handle] || {}, b = (k.bullets || []).slice(0, 2).join(" y ").replace(/^./, (c) => c.toLowerCase());
        const fits = (up.cat === "mesa" && (S.use === "casa" || (S.who === "regalo" && S.likes !== "campo"))) ||
          (up.cat === "guias" && S.who !== "regalo" && (S.use === "campo" || S.use === "estudio" || S.who === "ciencia")) ||
          (up.cat === "optica" && S.use === "campo") || (up.cat === "ninos" && S.who === "nino");
        if (fits) {
          const why = S.who === "regalo" ? `es un regalo que se recuerda${b ? ": " + b : ""}` : S.use === "casa" ? `es justo para disfrutar en casa${b ? ": " + b : ""}` : `encaja con lo que buscas${b ? ": " + b : ""}`;
          const tip = up.cat === "mesa" ? "Tip: va en empaque protegido y, si es para regalar, con tarjeta y sin precio en el paquete." : up.cat === "guias" ? "Tip: muchos la llevan junto con la libreta de campo para anotar lo que ven; así se aprende el doble de rápido." : "";
          return R(up.handle, why, tip, (k.combo || []).slice(0, 1));
        }
      }

      const reg = S.region && window.REGIONS.find((r) => r.id === S.region);
      if (S.who === "nino") return S.age && S.age < 7
        ? R("cartilla-colorear-mamiferos-colombia", "a esa edad lo que más engancha es colorear y reconocer animales", "Tip: llévale 2 o 3 cartillas de regiones distintas y armen juntos un “álbum” de lo que vean en el parque.", ["cartilla-colorear-aves-caribe"])
        : R("binoculares-aurosports-10x25", "a esa edad ya disfrutan buscar aves por su cuenta y estos son livianos y de su tamaño", "Tip: súmale la libreta de campo; anotar lo que ven los vuelve pequeños naturalistas.", ["accesorios-libreta-notas-pajarear-campo", "cartilla-colorear-mamiferos-colombia"]);
      if (S.who === "regalo") {
        if (S.likes === "campo") return S.interest.includes("mamiferos") ? R("guia-ilustrada-de-los-mamiferos-de-colombia", "a alguien que sale al campo le sirve más un libro que use que uno que solo mire, y esta es la primera guía ilustrada de mamíferos del país", "Tip: si ya tiene guía de aves, esta es la que casi nadie tiene todavía.") : R("guia-de-campo-aves-de-colombia", "a alguien que sale al campo le sirve más un libro que use que uno que solo mire, y es la guía que llevan los pajareros del país", "Tip: pregúntale disimuladamente si ya tiene una guía; si la tiene, la de Mamíferos es el regalo perfecto.", ["guia-ilustrada-de-los-mamiferos-de-colombia"]);
        if (S.likes === "animales") return R("guia-ilustrada-de-los-mamiferos-de-colombia", "para alguien que ama los animales es un descubrimiento: jaguares, osos de anteojos, delfines… las 553 especies del país", "Tip: va con forro, postal y cartilla de obsequio, y te la enviamos con tarjeta y sin precio.");
        return R("libros-las-aves-mas-hermosas-de-colombia", "es de esos libros que se exhiben en la sala y se hojean una y otra vez: cerca de 1.000 fotografías en gran formato y pasta dura", "Tip: si quieres algo similar en otro tema, Mariposas Andinas es igual de impactante.", ["libros-mariposas-andinas-de-colombia"]);
      }
      if (S.who === "ciencia" || S.use === "estudio") return S.interest.includes("aves") ? R("guia-de-campo-aves-de-colombia", "para trabajo técnico necesitas taxonomía actualizada (eBird/Clements) y mapas de distribución", "Tip: la libreta de campo con el índice de familias agiliza mucho los registros en salidas académicas.", ["accesorios-libreta-notas-pajarear-campo"]) : R("guia-ilustrada-de-los-mamiferos-de-colombia", "trae las 553 especies con estado de conservación (IUCN, MinAmbiente, CITES) y mapas: es referencia para clase o monitoreo", "Tip: para monitoreo de fauna, muchos la combinan con una cámara trampa.", ["guia-de-campo-aves-de-colombia"]);
      if (S.use === "casa") return R("libros-las-aves-mas-hermosas-de-colombia", "si es para disfrutar en casa, lo que más se luce es el gran formato: ~1.000 fotos y pasta dura de lujo", "Tip: trae QR con los cantos de las aves; a las visitas les encanta.", ["libros-mariposas-andinas-de-colombia"]);
      if (S.use === "campo" && S.interest.includes("binos")) return S.level === "inicio"
        ? R("binoculares-megrezo-10-42", "para empezar no necesitas gastar en óptica de gama alta: 10×42 es el aumento más usado en pajareo y estos traen soporte para el celular", "Tip: con binoculares y una guía de campo el pajareo se disfruta el doble; la Guía de las Aves de Colombia está con obsequio.", ["guia-de-campo-aves-de-colombia"])
        : R("binoculares-vortex-optics-triumph-hd-10-42", "si ya pajareas, el salto de calidad se nota en la nitidez y el color: óptica HD, impermeables y garantía Vortex de por vida", "Tip: si pajareas más en bosque cerrado, un 8×42 te da más luz y campo visual; pregúntame por el Diamondback 8×42.", ["binoculares-vortex-diamondback-hd-8-42"]);
      if (S.use === "campo") {
        if (S.level === "inicio" && reg && S.where !== "pais") return R(reg.guide, `como estás empezando y vas a pajarear en ${reg.name}, una guía regional es más liviana y te muestra solo las aves que de verdad vas a ver`, "Tip de pajarero: empieza por las aves de tu barrio o un parque cercano; con la guía y una libreta aprendes el doble de rápido.", ["accesorios-libreta-notas-pajarear-campo"]);
        if (S.level === "inicio") return R("guia-de-campo-aves-de-colombia", "para empezar con buen pie conviene una sola guía que te sirva en todo el país; además trae un capítulo de consejos para aprender a identificar", "Tip: si aún no tienes binoculares, los Megrezo 10×42 son ideales para comenzar sin gastar de más.", ["binoculares-megrezo-10-42", "accesorios-libreta-notas-pajarear-campo"]);
        if (reg && S.where !== "pais") return R("guia-de-campo-aves-de-colombia", `si ya pajareas, la nacional es la referencia completa; y si vas a ${reg.name}, la regional te sirve de complemento liviano`, "Tip: muchos pajareros llevan la regional en la mochila y dejan la nacional en el carro o el hotel.", [reg.guide]);
        return R("guia-de-campo-aves-de-colombia", "si ya pajareas, es la referencia completa: ~2.100 especies, ~2.000 mapas y taxonomía eBird, así que tus listas cuadran", "Tip: si tus binoculares ya te quedan cortos, los Vortex Triumph HD tienen garantía de por vida.", ["binoculares-vortex-optics-triumph-hd-10-42"]);
      }
      return R("guia-de-campo-aves-de-colombia", "es nuestra referencia más querida", "");
    }
    function recommendMsg(intro) {
      const r = decide(); S.product = r.p.handle; S.recommended = r.p.handle;
      const g = gift(r.p);
      const parts = [
        `${intro || pick("rec_intro", ["Con lo que me cuentas, te recomiendo", "Por lo que me dices, iría por", "Entonces la indicada es"])} ${T1(r.p)} · ${price(r.p)}, porque ${r.why}.`,
        g ? `Además va con ${g} de obsequio 🎁` : "",
        r.tip,
      ].filter(Boolean);
      S.lastQ = S.city ? "closing" : null;
      const q = S.city ? (channel === "web" ? "¿Te la agrego al carrito o quieres que te muestre cómo es por dentro?" : "¿Te envío el link de pago o prefieres ver primero cómo es por dentro?") : ask("city").q;
      return { text: parts.join("\n") + "\n" + q, products: [r.p, ...r.extra.slice(0, 1)], chips: S.city ? close(r.p) : Q.city.chips };
    }
    /** Respuesta informativa corta + la siguiente pregunta de descubrimiento. */
    function answerThenProbe(info, prods) {
      if (ready() && !S.recommended) { const m = recommendMsg(); m.text = info + "\n" + m.text; return m; }
      const k = nextQ(); const a = ask(k);
      return { text: info + (a ? "\n" + a.q : ""), products: prods, chips: a ? a.chips : close() };
    }
    function captureNudge(out) {
      if (S.phone || S.phoneAsked || channel !== "web" || S.turns < 4) return;
      S.phoneAsked = true;
      out.push({ text: `Si te sirve${nm()}, te puedo mandar esto por WhatsApp con fotos y el link, para que lo veas con calma. ¿Me dejas tu número?`, chips: ["Te dejo mi número", "Sigamos aquí"] });
    }

    function welcome(ctx = {}) {
      if (ctx.product && byH[ctx.product]) {
        const p = byH[ctx.product]; S.product = p.handle;
        if (p.cat === "mesa") S.use = S.use || "casa"; if (p.cat === "ninos") S.who = "nino";
        return [{ text: `¡Hola! Soy Ensi 🐦, del equipo de Ensifera. Veo que te interesa ${T1(p)}.\n${pick("w_p", ["¿Qué te llamó la atención de este?", "¿La estás mirando para ti o para regalar?"])}`, chips: ["Es para mí", "Es un regalo", "¿Cuánto vale con envío?"] }];
      }
      if (ctx.persona) {
        const map = { campo: ["yo", "campo"], regalo: ["regalo", null], decorar: ["yo", "casa"], ninos: ["nino", null], ciencia: ["ciencia", "estudio"] }[ctx.persona] || [];
        S.who = map[0]; S.use = map[1] || S.use;
        const a = ask(nextQ());
        return [{ text: `¡Hola! Soy Ensi 🐦. Te ayudo a acertar con la elección. ${a ? a.q : ""}`, chips: a ? a.chips : [] }];
      }
      if (ctx === "binoculares") { S.who = "yo"; S.use = "campo"; S.interest.push("binos"); const a = ask("level"); return [{ text: `¡Hola! Soy Ensi 🔭. Elegir binoculares es más fácil de lo que parece. ${a.q}`, chips: a.chips }]; }
      const a = ask("who");
      return [{ text: channel === "whatsapp" ? `¡Hola! 👋 Gracias por escribir a Ensifera Editores. Soy Ensi 🐦\nCuéntame qué te llamó la atención del anuncio. ${a.q}` : `¡Hola! Soy Ensi 🐦, del equipo de Ensifera. Me encanta ayudar a elegir el libro indicado.\n${a.q}`, chips: a.chips }];
    }

    function reply(raw) {
      const t = norm(raw); S.turns++;
      const out = [];
      const nameM = raw.match(/(?:me llamo|mi nombre es|soy)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)/i);
      if (nameM && !/^(de|el|la|un|una|biologo|biologa|estudiante|docente|profesor|profesora|nuevo|nueva|guia|principiante)$/i.test(nameM[1])) S.name = nameM[1][0].toUpperCase() + nameM[1].slice(1).toLowerCase();
      const phoneM = raw.replace(/[\s-]/g, "").match(/(?:\+?57)?(3\d{9})/);
      if (phoneM) {
        S.phone = "+57" + phoneM[1];
        window.ENS_TRACK && window.ENS_TRACK.upsertLead({ phone: S.phone, name: S.name || undefined, stage: "conversando", via: channel === "web" ? "Chat web (Ensi)" : "WhatsApp" });
        window.ENS_TRACK && window.ENS_TRACK.ev("lead", { step: "bot_phone" });
        out.push({ text: `¡Listo${nm()}! Te escribo al ${S.phone} con el resumen 💚 Mientras tanto, si quieres seguimos aquí.`, chips: ["Ir a pagar", "Tengo otra pregunta"] });
        return out;
      }
      const prevQ = S.lastQ;
      const city = findCity(t); if (city) S.city = city.c;
      const budget = parseBudget(t); if (budget) S.budget = budget;
      const prods = findProducts(t); if (prods[0]) { S.product = prods[0].handle; S.userProduct = prods[0].handle; prods.forEach((p) => S.interest.push(p.cat === "guias" && /mamifer/.test(p.handle) ? "mamiferos" : p.cat)); }
      const region = findRegion(t); if (region) { S.region = region.id; S.where = S.where || "region"; }
      const snap = JSON.stringify([S.who, S.use, S.level, S.where, S.likes, S.age, S.region, [...new Set(S.interest)].join()]);
      readSlots(t, raw);
      const changed = snap !== JSON.stringify([S.who, S.use, S.level, S.where, S.likes, S.age, S.region, [...new Set(S.interest)].join()]);
      const cur = S.product && byH[S.product];

      /* 0. visitantes que escriben en inglés (vistos en la bandeja real) */
      const EN = /\b(hello|hi there|thank you|thanks|i want|i would like|price|how much|book|guide|shipping|buy|english)\b/.test(t) && !/\b(hola|gracias|quiero|precio|libro|guia|envio)\b/.test(t);
      if (EN) {
        const f = byH["guia-field-guide-to-the-birds-of-colombia"]; S.product = f.handle; S.lang = "en";
        if (/thank/.test(t) && S.turns > 1) { out.push({ text: `You're welcome! 🐦 Anything else I can help you with?`, chips: ["Shipping", "Talk to an advisor"] }); return out; }
        out.push({ text: `Hi! I'm Ensi from Ensifera 🐦 We have the **Field Guide to the Birds of Colombia** in English (${fmt(f.price)}): ~2,100 species, 5,000+ illustrations and ~2,000 maps.\nAre you birding in Colombia soon, or is it a gift?`, products: [f], chips: ["Birding trip", "It's a gift", "Talk to an advisor"] });
        return out;
      }
      if (S.lang === "en" && /(birding trip|gift|trip|soon|next week|month)/.test(t)) {
        const f = byH["guia-field-guide-to-the-birds-of-colombia"];
        out.push({ text: /gift/.test(t) ? `Lovely! It ships with a gift card and no price on the package. Where should we send it?` : `Great! Tip: if you'll visit one region (e.g. Cali, Santa Marta or the Coffee Region), ask me for the lighter regional guide too. Where should we ship it, or would you pick it up in Cali or Bogotá?`, products: [f], chips: ["Bogotá", "Cali", "Other city"] });
        return out;
      }
      /* 1. relevos y casos sensibles */
      if (I.complaint.test(t)) { out.push({ text: `Uy, lo siento mucho${nm()} 🙏 Eso hay que resolverlo ya. Te paso con una persona del equipo con prioridad. ¿Me compartes el número de pedido o el celular con el que compraste?`, cta: "wa" }); return out; }
      if (I.human.test(t) && !/link/.test(t)) { out.push({ text: `¡Claro${nm()}! Te paso con un asesor por WhatsApp (${B.hours}) y le dejo el resumen de lo que hablamos, para que no repitas nada.`, cta: "wa" }); return out; }
      if (I.wholesale.test(t)) { out.push({ text: `¡Qué bien! Para colegios, librerías y compras por cantidad hay condiciones especiales. ¿Más o menos cuántas unidades y de qué títulos? Con eso le paso el caso al área comercial.`, cta: "wa" }); return out; }
      if (I.tours.test(t)) { out.push({ text: `Las salidas de avistamiento las organiza Ensifera Nature en Cali (4,9★ en Google). Te conecto con el equipo para fechas. ¿Ya tienes guía para llevar al tour?`, cta: "wa", chips: ["Aún no", "Sí, ya tengo"] }); return out; }

      /* 2b. intención alta (mensaje típico del anuncio: "Hola! deseo adquirir la guía…"): cerrar, no interrogar */
      if (/(deseo adquirir|quiero adquirir|quiero comprar|deseo comprar|me interesa comprar|la quiero|lo quiero|quiero pedir|quiero (el|la) (libro|guia))/.test(t) && cur) {
        const g = gift(cur);
        S.recommended = cur.handle; S.lastQ = S.city ? "closing" : "city";
        const when = S.city ? ship() : "el envío es gratis a ciudades principales y llega en 1 a 3 días hábiles";
        const ask2 = S.city ? (channel === "web" ? "¿Te llevo al pago seguro?" : "¿Te envío el link de pago o prefieres pagar contra entrega?") : "Solo dime a qué ciudad te la enviamos y te la separo de una vez 😊";
        out.push({ text: `¡Excelente elección${nm()}! 🙌 ${T1(cur)} queda en ${price(cur)}${g ? `, con ${g} de obsequio` : ""}; ${when}.\n${ask2}`, products: [cur], chips: S.city ? close(cur) : Q.city.chips, action: channel === "web" ? { type: "add", handle: cur.handle } : undefined });
        return out;
      }
      if (/(que|cual) edicion|ultima edicion|edicion (es|3|tres|nueva)|version mas reciente/.test(t)) {
        const g = byH["guia-de-campo-aves-de-colombia"]; S.product = S.product || g.handle;
        out.push(answerThenProbe(`Es la edición más reciente: sigue la taxonomía eBird/Clements de octubre de 2022 y trae QR con recursos que se actualizan en línea. La versión en inglés es la 4.ª edición.`, [g]));
        return out;
      }
      /* 2. acciones de compra */
      if (/te dejo mi numero|mi numero es|mi whatsapp/.test(t)) { out.push({ text: `¡Perfecto! Escríbelo aquí (10 dígitos, ej. 300 123 4567) 📲` }); return out; }
      if (/(agregala|agregalo|agregarla|agregarlo|al carrito|anadir)/.test(t) && cur) {
        const c = (KB[cur.handle]?.combo || []).map((h) => byH[h]).filter(Boolean)[0];
        out.push({ text: `¡Hecho! ${T1(cur)} ya está en tu carrito 🛒${c ? `\nUna pregunta antes de pagar: ¿ya tienes ${c.cat === "optica" ? "binoculares" : "algo como " + c.title.toLowerCase()}? Si no, llevándolo junto te queda con −${P.comboDiscount * 100}%.` : ""}`, products: c ? [c] : undefined, action: { type: "add", handle: cur.handle }, chips: c ? ["Sí, ya tengo", "No, agrégalo", "Ir a pagar"] : ["Ir a pagar"] });
        S.lastQ = "upsell"; S.pendingUpsell = c && c.handle; return out;
      }
      if (S.lastQ === "upsell" && /no,? agregal|agregal|dale|si,? agrega/.test(t) && S.pendingUpsell) { out.push({ text: `¡Listo, agregado con el descuento de combo! ¿Vamos a pagar?`, action: { type: "combo", handles: [S.pendingUpsell] }, chips: ["Ir a pagar"] }); S.lastQ = null; return out; }
      if (/ir a pagar|link de pago|envia(me)? el link|pagar ya|terminar (la )?compra/.test(t)) {
        if (channel === "web") out.push({ text: `¡Vamos! 🙌 Son 3 pasos y menos de 2 minutos; antes de pagar ves el costo exacto de envío a tu municipio.`, action: { type: "checkout", handle: cur && cur.handle } });
        else out.push({ text: `¡Genial${nm()}! Aquí está tu link seguro (tarjeta, PSE, Nequi o Llave):\n👉 ensifera.co/checkout/${cur ? cur.handle : "carrito"}\n${S.city ? `Lo despachamos a ${S.city}.` : "¿A qué ciudad lo enviamos?"}`, chips: S.city ? ["Prefiero contra entrega", "Gracias"] : Q.city.chips });
        return out;
      }
      if (/contra ?entrega/.test(t) && /(prefiero|quiero|si|pagar)/.test(t)) { out.push({ text: `¡Claro! En ciudades principales puedes pagar al recibir 💵 Para programarlo necesito: nombre completo, cédula, ciudad, dirección con barrio y un correo. ¿Me los compartes?` }); return out; }
      if (/(por dentro|interior|fotos|ver paginas|como es)/.test(t) && cur) { out.push({ text: `¡Mira! Así se ve por dentro 👇 ${cur.cat === "guias" ? "Cada especie tiene ilustración, mapa y datos clave en la misma página, para identificar rápido en campo." : "Fotografía a página completa y textos cortos que se disfrutan hojeando."}\n¿Qué te parece? ¿Es lo que tenías en mente?`, products: [cur], chips: ["Me encanta", "Tengo una duda", "Muéstrame otra opción"] }); return out; }

      /* 3. objeciones: primero entender el porqué */
      if (/ayerbe|otra guia|otra editorial|la de miles o/.test(t)) {
        out.push({ text: `¡Buena pregunta! La de Ayerbe es otra obra muy linda; nosotros editamos la de **Miles McMullan**. Para recomendarte bien: ¿qué es lo que más te gusta de esas ilustraciones?`, chips: ["El estilo del dibujo", "Que sean más grandes", "Me la recomendaron"] });
        S.lastQ = "competitor"; return out;
      }
      if (S.lastQ === "competitor") {
        out.push({ text: `Te entiendo. Te cuento lo que hace distinta a la McMullan en campo: es de tamaño mano para la mochila, trae ~2.000 mapas de distribución en la misma página, taxonomía eBird actualizada y por eso la usan la mayoría de guías del país (+35.000 ejemplares). ¿Te mando fotos de algunas páginas para que compares el estilo?`, products: [byH["guia-de-campo-aves-de-colombia"]], chips: ["Sí, muéstrame", "Igual prefiero la otra"] });
        S.lastQ = null; S.product = "guia-de-campo-aves-de-colombia"; return out;
      }
      if (S.lastQ === "price_why") {
        S.lastQ = null;
        if (/presupuesto|plata|alcanza|mes|quincena|descuento/.test(t)) {
          const alt = cur && /guia-de-campo|field-guide/.test(cur.handle) ? byH["guia-aves-andes-colombianos"] : cur && cur.cat === "mesa" ? byH["libros-alas-de-colombia-arte-color-vuelo"] : cur && cur.cat === "optica" ? byH["binoculares-megrezo-10-42"] : null;
          out.push({ text: `Listo, entonces busquemos que te quede cómodo: puedes pagar a cuotas o contra entrega, y el envío ya va incluido.${alt ? (S.who === "regalo" ? ` Y si prefieres un detalle más económico, ${T1(alt)} (${fmt(alt.price)}) también es un regalo muy lindo.` : ` Y si prefieres arrancar con algo más liviano, ${T1(alt)} (${fmt(alt.price)}) es excelente para empezar.`) : ""}\n¿Cuál de las dos opciones te sirve más?`, products: alt ? [alt] : undefined, chips: alt ? ["Pagar a cuotas", "Ver la más económica"] : ["Pagar a cuotas", "Contra entrega"] });
        } else {
          const a = ask(nextQ() || "use");
          out.push({ text: `Perfecto, entonces lo importante es que aciertes 🙌 ${a.q}`, chips: a.chips });
        }
        return out;
      }
      if (S.lastQ === "doubt") {
        S.lastQ = null;
        if (/precio|plata|caro/.test(t)) { S.lastQ = "price_why"; return reply("es el presupuesto"); }
        if (/gustar|le guste/.test(t)) { out.push({ text: `Te entiendo, regalar libros da nervios 😅 Por eso lo enviamos con tarjeta y sin precio, y si llega con cualquier defecto lo cambiamos. ${ask("likes").q}`, chips: Q.likes.chips }); return out; }
        if (/comparar|otra/.test(t)) { out.push({ text: `¡Bien hecho comparar! ¿Con cuál la estás comparando? Te digo con honestidad las diferencias.`, chips: ["Con una app", "Con otra guía", "Con otro libro de Ensifera"] }); S.lastQ = "competitor"; return out; }
        out.push({ text: `¡Perfecto! Si quieres te guardo el carrito y te escribo con el resumen. ¿Te dejo el recordatorio por WhatsApp?`, chips: ["Te dejo mi número", "No, gracias"] }); return out;
      }
      if (I.expensive.test(t) && !(budget && /presupuesto|hasta|tengo/.test(t))) {
        S.objections.push("precio");
        out.push({ text: `${pick("emp_price", ["Te entiendo, es una inversión.", "Tiene sentido mirarlo con calma.", "Gracias por decírmelo con confianza."])} Para ayudarte de verdad: ¿es más por el presupuesto de este momento, o porque no estás seguro de que sea la indicada para ti?`, chips: ["Es el presupuesto", "No sé si es la indicada", "Busco descuento"] });
        S.lastQ = "price_why"; return out;
      }
      if (I.later.test(t)) {
        S.objections.push("lo pienso");
        out.push({ text: `¡Claro${nm()}, tómate tu tiempo! Solo por curiosidad, ¿qué es lo que te hace dudar? A veces es una pregunta que resolvemos en un minuto.`, chips: ["El precio", "Si le va a gustar", "Comparar con otra", "Nada, solo lo pienso"] });
        S.lastQ = "doubt"; return out;
      }
      if (I.trust.test(t) || /si no (me|le) gusta/.test(t)) {
        out.push({ text: `Pregunta muy válida 💚 Somos la editorial de la Guía de campo de las Aves de Colombia (+35.000 vendidas), con tienda física en Cali y 4,9★ en Google. Puedes pagar contra entrega, y si algo llega con defecto, lo cambiamos sin costo.\n¿Prefieres pagar al recibir para estar tranquilo?`, chips: ["Sí, contra entrega", "Prefiero pagar en línea"] });
        return out;
      }
      if (I.app.test(t)) {
        const g = byH["guia-de-campo-aves-de-colombia"]; S.product = g.handle;
        out.push(answerThenProbe(`¡Las apps son geniales y se complementan con la guía! La diferencia en campo: la guía no necesita señal ni batería y te deja comparar especies parecidas lado a lado. Además usa la misma taxonomía de eBird, así que tus listas cuadran.`, [g]));
        return out;
      }
      if (/(contiene|trae|tiene|incluye|estan).*(andes|regional|region)|(andes|regional).*(contiene|trae|incluye)/.test(t)) {
        const g = byH["guia-de-campo-aves-de-colombia"]; S.product = g.handle;
        out.push({ text: `¡Sí! La **Guía de campo de las Aves de Colombia** trae todas las aves del país (~2.100 especies), incluidas las de los Andes. La regional es más liviana; la nacional es la completa.\n¿Vas a pajarear solo en los Andes o también en otras regiones? Con eso te digo cuál te rinde más.`, products: [g], chips: ["Solo en los Andes", "En varias regiones"] });
        S.lastQ = "where"; return out;
      }

      /* 4. preguntas informativas: respuesta corta + 1 pregunta */
      if (I.updated.test(t)) { out.push(answerThenProbe(`Sí 🙌 La Guía de campo usa taxonomía eBird/Clements (octubre 2022) y la de Mamíferos registra las 553 especies conocidas a 2025.`)); return out; }
      if (I.english.test(t)) { const f = byH["guia-field-guide-to-the-birds-of-colombia"]; S.product = f.handle; out.push({ text: `¡Sí! Tenemos la **Field Guide to the Birds of Colombia** (${fmt(f.price)}), la misma referencia escrita en inglés. ¿Es para ti o para alguien que viene de afuera?`, products: [f], chips: ["Para mí", "Para un visitante"] }); S.lastQ = "who"; return out; }
      if (I.invoice.test(t)) { out.push({ text: `Sí, emitimos factura electrónica a persona o empresa (NIT); en el pago marcas “Necesito factura”. ¿La compra es para la empresa?`, chips: ["Sí, para empresa", "No, personal"] }); return out; }
      if (I.store.test(t) && !I.shipping.test(t)) { out.push({ text: `Tenemos tiendas en ${(B.store.list || [B.store.label]).join(" y en ")} (${B.hours}). También puedes comprar aquí y recogerlo en 2 horas, o te lo enviamos gratis a ciudades principales. ¿En qué ciudad estás?`, chips: ["Bogotá", "Cali", "Otra ciudad"] }); S.lastQ = "city"; return out; }
      if (I.shipping.test(t) || (city && prevQ === "city")) {
        if (!S.city) { out.push({ text: `¡Enviamos a toda Colombia! A ciudades principales va gratis. ¿A qué ciudad sería? Así te digo la fecha exacta.`, chips: Q.city.chips }); S.lastQ = "city"; return out; }
        const info = `¡Perfecto! ${ship().charAt(0).toUpperCase() + ship().slice(1)} 🚚`; S.lastQ = "closing";
        if (cur && S.recommended) { out.push({ text: `${info}\n${channel === "web" ? "¿Te la agrego al carrito?" : "¿Te envío el link de pago?"}`, products: [cur], chips: close(cur) }); return out; }
        out.push(answerThenProbe(info)); return out;
      }
      if (I.payment.test(t) && !I.price.test(t)) { out.push({ text: `Puedes pagar con tarjeta, PSE, Nequi, transferencia Bancolombia o Llave, a cuotas, o contra entrega en ciudades principales. ¿Cuál te queda más cómoda?`, chips: ["Contra entrega", "A cuotas", "Tarjeta o PSE"] }); return out; }
      if (I.binos.test(t)) {
        S.who = S.who || "yo"; S.use = "campo"; S.interest.push("binos");
        if (!S.level) { const a = ask("level"); out.push({ text: `¡Claro! Para recomendarte bien los binoculares, ${low(a.q)}`, chips: a.chips }); return out; }
        if (!S.recommended || changed) { out.push(recommendMsg()); return out; }
        const h = S.level === "inicio" ? "binoculares-megrezo-10-42" : "binoculares-vortex-optics-triumph-hd-10-42";
        const p = byH[h]; S.product = h;
        out.push({ text: S.level === "inicio" ? `Para empezar te recomiendo los ${T1(p)} (${fmt(p.price)}): 10×42, livianos y con soporte para tomar fotos con el celular. Tip: 10×42 es el aumento más usado en pajareo, no necesitas más.\n¿Ya tienes guía para identificar lo que veas?` : `Si ya pajareas, los ${T1(p)} (${fmt(p.price)}) son el salto de calidad: óptica HD, impermeables y garantía Vortex de por vida.\n¿Pajareas más en bosque cerrado o en espacios abiertos?`, products: [p], chips: S.level === "inicio" ? ["Aún no", "Sí, ya tengo"] : ["Bosque", "Espacios abiertos"] });
        return out;
      }
      if (I.price.test(t) && !cur && /(guia|guias|aves|libro|libros|mamifer)/.test(t)) { S.product = /mamifer/.test(t) ? "guia-ilustrada-de-los-mamiferos-de-colombia" : "guia-de-campo-aves-de-colombia"; return reply(raw); }
      if (I.price.test(t) && cur) {
        const g = gift(cur);
        const why = S.recommended ? "" : ask(nextQ() || "city");
        out.push({ text: `${T1(cur)} está en ${price(cur)}${g ? ` y va con ${g} de obsequio 🎁` : ""}; ${ship()}.\n${why ? why.q : channel === "web" ? "¿Te la agrego al carrito?" : "¿Te envío los datos para pagar y la separamos hoy? 😊"}`, products: [cur], chips: why ? why.chips : close(cur) });
        return out;
      }
      if (I.compare.test(t) && !prods[0]) { const a = ask(nextQ() || "who"); out.push({ text: `¡Te ayudo a decidir! Más que la “mejor”, buscamos la indicada para ti. ${a.q}`, chips: a.chips }); return out; }
      if (budget) { S.budget = budget; out.push(answerThenProbe(`Perfecto, con ${fmt(budget)} hay muy buenas opciones.`)); return out; }

      /* 5. mención de producto: 1 frase de valor + pregunta del porqué */
      if (prods[0]) {
        const p = prods[0], k = KB[p.handle];
        if (prods[1] && prods[1].handle !== p.handle && KB[p.handle] && KB[prods[1].handle]) {
          const q = prods[1];
          out.push({ text: `¡Te interesan dos joyas! ${T1(p)} (${fmt(p.price)}) y ${T1(q)} (${fmt(q.price)}). Tip: llevándolas juntas tienes −${P.comboDiscount * 100}% en la segunda${gift(p) || gift(q) ? " y cada una trae su obsequio" : ""}.\n¿Son las dos para ti o una es para regalar?`, products: [p, q], chips: ["Las dos para mí", "Una es regalo"] });
          S.pendingCombo = [p.handle, q.handle]; S.lastQ = "who"; return out;
        }
        const one = k ? k.hook : p.desc.split("\n")[0].slice(0, 140);
        out.push(answerThenProbe(`${pick("p_open", ["¡Buena elección para mirar!", "¡Esa es de las favoritas!", "¡Me encanta que preguntes por esa!"])} ${T1(p)}. ${one}`, [p]));
        captureNudge(out); return out;
      }

      /* 6. respuestas a la pregunta en curso */
      if (/(las dos para mi)/.test(t) && S.pendingCombo) { out.push({ text: `¡Gran combo! Te las dejo juntas con el descuento. ¿Te las agrego al carrito?`, chips: ["Sí, agrégalas", "Primero una pregunta"] }); S.lastQ = "combo"; return out; }
      if (S.lastQ === "combo" && /si/.test(t) && S.pendingCombo) { out.push({ text: `¡Listo, combo en tu carrito! 🛒 ${S.city ? "¿Vamos a pagar?" : ask("city").q}`, action: { type: "combo", handles: S.pendingCombo }, chips: S.city ? ["Ir a pagar"] : Q.city.chips }); return out; }
      if (S.lastQ === "where" && /solo en los andes/.test(t)) { S.region = "andes"; S.where = "region"; }
      if (S.lastQ === "where" && /varias regiones/.test(t)) S.where = "pais";
      if (S.city && prevQ === "city") {
        S.lastQ = "closing";
        if (S.recommended) { const p = byH[S.recommended]; out.push({ text: `¡Qué bien! ${ship().charAt(0).toUpperCase() + ship().slice(1)}.\n${channel === "web" ? "¿Te la agrego al carrito?" : "¿Te envío los datos para pagar y la separamos hoy? 😊"}`, products: [p], chips: close(p) }); return out; }
        out.push(answerThenProbe(`¡Perfecto! ${ship().charAt(0).toUpperCase() + ship().slice(1)}.`)); return out;
      }
      if (I.thanks.test(t) && !changed) { out.push({ text: pick("thx", [`¡Con gusto${nm()}! Antes de que te vayas: ¿te quedó alguna duda o te muestro cómo es por dentro?`, `¡A ti! Si quieres te guardo lo que vimos y te escribo con el resumen. ¿Te parece?`]), chips: ["¿Cómo es por dentro?", "Te dejo mi número", "Todo claro"] }); return out; }
      if (ready() && !S.recommended) { out.push(recommendMsg()); captureNudge(out); return out; }
      if (ready() && S.recommended && changed) { out.push(recommendMsg(pick("rec2", ["Entonces ajusto mi recomendación:", "Con eso, mejor te recomiendo"]))); return out; }
      const k = nextQ();
      if (k && (S.who || S.use || S.likes || S.level)) { const a = ask(k); out.push({ text: `${pick("ack", ["¡Entiendo!", "¡Perfecto!", "¡Qué bien!", "Listo."])} ${a.q}`, chips: a.chips }); return out; }

      /* 7. cortesía y cierre de conversaciones que se apagan */
      if (I.greet.test(t)) { out.push(...welcome()); return out; }
      if (nameM && S.name) { const a = ask(nextQ() || "who"); out.push({ text: `¡Mucho gusto, ${S.name}! ${a.q}`, chips: a.chips }); return out; }
      if (I.no.test(t)) { out.push({ text: `¡Sin problema! ¿Hay algo que te gustaría saber? Envíos, pagos o comparar opciones.`, chips: ["Envíos", "Pagos", "Comparar"] }); return out; }
      const a = ask(nextQ() || "who");
      out.push({ text: `${pick("fb", ["Quiero entenderte bien para no recomendarte cualquier cosa 🙂", "Cuéntame un poquito más para ayudarte mejor."])} ${a.q}`, chips: [...a.chips.slice(0, 2), "Hablar con un asesor"] });
      return out;
    }
    return { reply: (r) => reply(r).map((m) => ((m.text = m.text.replace(/\n{2,}/g, "\n")), m)), welcome, state: S, channel };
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
  const engine = createEngine({ channel: "web", state: JSON.parse(sessionStorage.getItem("ens_bot_state") || "null") || {} });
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
  async function botSay(msgs) {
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
    if (!opened) {
      opened = true;
      if (log.length) log.forEach((m) => renderMsg(m, false));
      else botSay(engine.welcome(ctx));
    } else if (c) botSay(engine.welcome(ctx));
    setTimeout(() => $("#ensiIn").focus(), 300);
    window.ENS_TRACK && window.ENS_TRACK.ev("chat_open", { ctx: typeof ctx === "string" ? ctx : JSON.stringify(ctx) });
  }
  function close() { $("#ensi").classList.remove("on"); $("#ensi").setAttribute("aria-hidden", "true"); $("#ensiFab").classList.remove("hide"); document.body.classList.remove("ensi-open"); }

  $("#ensiFab").onclick = () => open();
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
  const hello = () => { if (!opened && !sessionStorage.getItem("ens_hello")) $("#ensiHello").hidden = false; };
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
      $("#ensiHelloText").textContent = `¿Dudas con “${p.title.length > 34 ? p.title.slice(0, 32) + "…" : p.title}”? Te respondo en segundos 🐦`;
      $("#ensiHello").hidden = false; ctx = { product: h };
    },
  };
})();
