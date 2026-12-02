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
    store: /\b(tienda fisica|tienda|direccion|donde (estan|quedan|queda)|ubicad|visitar|horario|abren|cierran|local)\b/,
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
      const words = norm(p.title).split(" ").filter((w) => w.length > 4 && !["guia", "colombia", "colombiana", "colombiano", "binoculares", "cartilla", "colorear", "libro", "libros"].includes(w));
      const s = words.filter((w) => t.includes(w)).length;
      if (s) hits.push({ h: p.handle, s });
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
    const REG = new Set(["los andes", "andes", "caribe", "amazonas", "pacifico", "orinoquia", "la montana"]);
    const list = CITIES().filter((o) => o.n.length > 3 && !REG.has(o.n) && new RegExp("\\b" + o.n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(t));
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
     ENGINE
     ======================================================================= */
  function createEngine(opts = {}) {
    const channel = opts.channel || "web"; // web | whatsapp
    const S = Object.assign({ persona: null, product: null, name: null, city: null, budget: null, turns: 0, used: {}, objections: [], phoneAsked: false, phone: null }, opts.state || {});
    const pick = (key, arr) => { const u = (S.used[key] = S.used[key] || 0); S.used[key]++; return arr[u % arr.length]; };
    const nm = () => (S.name ? `, ${S.name}` : "");
    const P1 = (p) => p && `**${p.title}** · ${fmt(p.price)}${p.compare ? ` (antes ${fmt(p.compare)})` : ""}`;
    const giftL = (p) => (p && window.GIFTS && window.GIFTS[p.handle] ? `\n🎁 De obsequio: ${window.GIFTS[p.handle].toLowerCase()}.` : "");
    const shipLine = () => (S.city ? (isMain(S.city) ? `A **${S.city}** el envío va incluido y llega en ${P.etaMain}.` : `A **${S.city}** el envío cuesta ${fmt(P.otherCityFee)} y llega en ${P.etaOther}.`) : `El envío va incluido a las ciudades principales.`);
    const ctaChips = (p) => (channel === "web" ? ["Agregar al carrito", "Ir a pagar", "Tengo otra duda"] : ["Quiero el link de pago", "Pago contra entrega", "Tengo otra duda"]);
    const personaPicks = (id) => (window.PERSONAS.find((x) => x.id === id) || window.PERSONAS[0]).picks.map((h) => byH[h]);

    function recommend(persona, budget) {
      let list = personaPicks(persona);
      if (budget) {
        const cats = { regalo: ["mesa", "guias"], decorar: ["mesa"], campo: ["guias", "optica", "accesorios"], ninos: ["ninos", "accesorios", "optica"], ciencia: ["guias", "optica"] }[persona] || ["guias", "mesa"];
        const within = CAT.filter((p) => p.price <= budget && p.available && cats.includes(p.cat)).sort((a, b) => cats.indexOf(a.cat) - cats.indexOf(b.cat) || b.price - a.price);
        const best = list.filter((p) => p.price <= budget);
        list = [...best, ...within.filter((p) => !best.includes(p))];
      }
      return list.slice(0, 3);
    }
    function askCaptureIfNeeded(out) {
      if (S.phone || S.phoneAsked || channel !== "web" || S.turns < 3) return;
      S.phoneAsked = true;
      out.push({ text: `Por cierto${nm()}: si quieres, déjame tu **WhatsApp** y te envío este resumen con fotos y el link de pago, para que lo tengas a mano 📲`, chips: ["Te dejo mi número", "Prefiero seguir aquí"] });
    }

    function welcome(ctx = {}) {
      if (ctx.product && byH[ctx.product]) {
        const p = byH[ctx.product]; S.product = p.handle;
        return [{ text: `¡Hola! Soy **Ensi** 🐦, del equipo de Ensifera. Veo que estás mirando ${P1(p)}.\n${KB[p.handle]?.hook || "Es una de nuestras referencias favoritas."}\n¿Es para ti o es un regalo?`, chips: ["Es para mí", "Es un regalo", "¿Cuánto demora el envío?", "Ver otras opciones"] }];
      }
      if (ctx.persona) {
        S.persona = ctx.persona;
        const per = window.PERSONAS.find((x) => x.id === ctx.persona);
        return [{ text: `¡Hola! Soy **Ensi** 🐦. Vi que buscas algo para “${per.label.toLowerCase()}”. ¿Tienes un presupuesto en mente? Así te recomiendo lo justo, ni más ni menos.`, chips: ["Hasta $100.000", "Hasta $250.000", "Lo mejor, sin límite"] }];
      }
      if (ctx === "binoculares") return [{ text: `¡Hola! Soy **Ensi** 🔭. Te ayudo a elegir binoculares sin enredos. ¿Ya pajareas o vas a empezar?`, chips: ["Voy a empezar", "Ya pajareo y quiero mejorar", "Son para un niño"] }];
      const g = channel === "whatsapp"
        ? `¡Hola! 👋 Gracias por escribir a **Ensifera Editores**. Soy Ensi, tu asesor virtual 🐦\nCuéntame, ¿qué te llamó la atención del anuncio?`
        : `¡Hola! Soy **Ensi** 🐦, asesor de Ensifera. Conozco cada guía y cada libro del catálogo.\n¿Buscas algo para ti o es un regalo?`;
      return [{ text: g, chips: ["Es un regalo", "Para pajarear en campo", "Para niños", "¿Hacen envíos a mi ciudad?"] }];
    }

    function reply(raw) {
      const t = norm(raw); S.turns++;
      const out = [];
      // datos que el cliente nos regala
      const nameM = raw.match(/(?:me llamo|mi nombre es|soy)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)/i);
      if (nameM && !/^(de|el|la|un|una|biologo|biologa|estudiante|docente|profesor|nuevo|nueva)$/i.test(nameM[1])) S.name = nameM[1][0].toUpperCase() + nameM[1].slice(1).toLowerCase();
      const phoneM = raw.replace(/[\s-]/g, "").match(/(?:\+?57)?(3\d{9})/);
      if (phoneM) {
        S.phone = "+57" + phoneM[1];
        window.ENS_TRACK && window.ENS_TRACK.upsertLead({ phone: S.phone, name: S.name || undefined, stage: "conversando", via: channel === "web" ? "Chat web (Ensi)" : "WhatsApp" });
        window.ENS_TRACK && window.ENS_TRACK.ev("lead", { step: "bot_phone" });
        out.push({ text: `¡Listo${nm()}! 💚 Guardé tu número **${S.phone}**. Te escribo por WhatsApp con el resumen y el link de pago. Si quieres, terminamos aquí mismo ahora.`, chips: ["Ir a pagar", "Seguir viendo"] });
        return out;
      }
      const city = findCity(t); if (city) S.city = city.c;
      const budget = parseBudget(t); if (budget) S.budget = budget;
      const prods = findProducts(t); if (prods[0]) S.product = prods[0].handle;
      const region = findRegion(t);
      const cur = S.product && byH[S.product];

      if (has(t, I.complaint)) {
        out.push({ text: `Lamento mucho lo que me cuentas${nm()} 🙏 Eso no es lo que queremos para ti. Te paso **de inmediato** con una persona del equipo para revisar tu caso con prioridad. ¿Me compartes tu número de pedido o el celular con el que compraste?`, cta: "wa" });
        return out;
      }
      if (has(t, I.human)) {
        out.push({ text: `¡Claro${nm()}! Te conecto con un asesor de nuestro equipo por WhatsApp (${B.hours}). Le paso el contexto de esta conversación para que no tengas que repetir nada 😉`, cta: "wa" });
        return out;
      }
      if (/te dejo mi numero|mi numero|mi whatsapp|mi celular/.test(t)) {
        out.push({ text: `¡Perfecto! Escríbelo aquí (10 dígitos, ej. 300 123 4567) 📲` });
        return out;
      }
      if (/agregar al carrito|agregalo|agregala|anadir/.test(t) && cur) {
        out.push({ text: `¡Hecho! Agregué ${P1(cur)} a tu carrito 🛒\n¿Le sumamos algo que lo complemente? Muchos lo llevan con estos (con −${P.comboDiscount * 100}% por combo):`, products: (KB[cur.handle]?.combo || []).map((h) => byH[h]).filter(Boolean).slice(0, 2), action: { type: "add", handle: cur.handle }, chips: ["Ir a pagar", "Así está bien"] });
        return out;
      }
      if (/ir a pagar|link de pago|pagar ya|terminar (la )?compra/.test(t)) {
        if (channel === "web") out.push({ text: `¡Vamos! 🙌 El pago es seguro y toma menos de 2 minutos. Elige tu municipio y te muestro el costo exacto de envío antes de pagar.`, action: { type: "checkout", handle: cur && cur.handle } });
        else out.push({ text: `¡Genial${nm()}! 🙌 Aquí tienes tu link de pago seguro (tarjeta, PSE, Nequi o cuotas):\n👉 ensifera.co/checkout/${cur ? cur.handle : "carrito"}\nApenas se confirme te aviso con el número de guía.${S.city ? ` Lo despachamos a **${S.city}**.` : " ¿A qué ciudad lo enviamos?"}`, chips: S.city ? ["Prefiero contra entrega", "Gracias"] : ["Cali", "Bogotá", "Medellín", "Otra ciudad"] });
        return out;
      }
      if (/pago contra entrega/.test(t)) {
        out.push({ text: `¡Claro que sí! En ciudades principales puedes pagar **contra entrega** 💵. Solo necesito: nombre completo, cédula, ciudad, dirección y barrio. ¿Me los compartes?` });
        return out;
      }

      // Objeciones (antes que intents informativos)
      if (has(t, I.expensive) && !(budget && /presupuesto|hasta|tengo/.test(t))) {
        S.objections.push("precio");
        const alt = cur && /guia-de-campo-aves|field-guide/.test(cur.handle) ? byH["guia-aves-andes-colombianos"] : cur && cur.cat === "mesa" ? byH["libros-alas-de-colombia-arte-color-vuelo"] : cur && cur.cat === "optica" ? byH["binoculares-megrezo-10-42"] : null;
        const empath = pick("emp_price", ["Te entiendo perfectamente, es una inversión y vale la pena que la pienses bien.", "Tiene todo el sentido que lo mires con calma; nadie quiere gastar de más.", "Gracias por contármelo con confianza, así te ayudo mejor."]);
        let value = cur && cur.handle === "guia-de-campo-aves-de-colombia" ? `Míralo así: son **528 páginas, ~2.100 especies y +5.000 ilustraciones** que vas a usar en cada salida durante años. Por eso más de **35.000 personas** ya la tienen. Sale a menos de lo que cuesta una salida de campo con guía.`
          : cur && cur.cat === "mesa" ? `Un cuadro de arte cuesta varias veces más, y este libro trae ${KB[cur.handle]?.bullets?.[0]?.toLowerCase() || "cientos de fotografías profesionales"}. Es un objeto que se exhibe, se regala y dura toda la vida.`
          : cur ? `${cur.title} es una herramienta que vas a usar muchísimo; ${KB[cur.handle]?.bullets?.[0] ? "trae " + KB[cur.handle].bullets[0].toLowerCase() : "es de nuestras referencias mejor calificadas"}.`
          : `Nuestros precios incluyen el envío a ciudades principales, así que no hay sorpresas al final.`;
        const opts = `\nPara que te quede más cómodo:\n• Puedes pagarlo en **cuotas** (Addi) o **contra entrega**.\n• Si llevas 2 o más, tienes **−${P.comboDiscount * 100}% en el combo**.` + (alt ? `\n• Si prefieres empezar con algo más liviano: ${P1(alt)}.` : "");
        out.push({ text: `${empath}\n${value}${opts}\n¿Cuál de estas opciones te sirve más?`, products: alt ? [alt] : undefined, chips: ["Pagar a cuotas", "Ver la opción más económica", "Ver combos"] });
        return out;
      }
      if (has(t, I.later)) {
        S.objections.push("lo pienso");
        out.push({ text: `¡Claro${nm()}, tómate tu tiempo! 😊 Es mejor comprar seguro que comprar rápido.\nPara que no se te pierda, puedo **guardarte el carrito** y enviarte un resumen por WhatsApp con fotos, precio y link. ${cur ? `Y si es para una fecha especial, recuerda que ${shipLine().toLowerCase()}` : ""}\n¿Hay algo puntual que te haga dudar? A veces es una pregunta que te puedo resolver ya.`, chips: ["Te dejo mi número", "¿Y si no me gusta?", "Es por el precio", "Es para un regalo y no sé si le gustará"] });
        return out;
      }
      if (has(t, I.trust) || /no me gusta|si no le gusta/.test(t)) {
        out.push({ text: `Pregunta muy válida 💚 Te cuento por qué puedes comprar tranquilo:\n• Somos la editorial de la **Guía de campo de las Aves de Colombia** (+35.000 ejemplares) y tenemos **tienda física en Cali**.\n• **4,9★ en Google**: “${window.REVIEWS[1].text.slice(0, 90)}…”\n• Pago por pasarela certificada, o **contra entrega** si prefieres pagar al recibir.\n• Si llega con cualquier defecto, **lo cambiamos sin costo**.\n¿Te gustaría pagar contra entrega para que estés 100% tranquilo?`, chips: ["Sí, contra entrega", "Prefiero pagar en línea"] });
        return out;
      }
      if (has(t, I.app)) {
        const g = byH["guia-de-campo-aves-de-colombia"]; S.product = g.handle;
        out.push({ text: `¡Las apps son geniales y se complementan perfecto con la guía! 📱+📗\nLa diferencia en campo:\n• **Sin señal ni batería** la guía siempre funciona (y en el bosque casi nunca hay señal).\n• Te deja **comparar especies parecidas lado a lado**: machos, hembras, juveniles y en vuelo.\n• Usa la misma taxonomía **eBird/Clements**, así que tus listas cuadran, y trae **QR** a recursos digitales.\nPor eso los guías profesionales siguen llevando la McMullan en la mochila. ¿Quieres verla?`, products: [g], chips: ctaChips(g) });
        return out;
      }
      if (has(t, I.updated)) {
        out.push({ text: `Sí 🙌 La **Guía de campo** usa taxonomía **eBird/Clements (octubre 2022)** e incluye QR con recursos digitales; las guías regionales también siguen Clements/eBird. La de **Mamíferos** registra las **553 especies** conocidas a inicios de 2025.\n¿Cuál te interesa?`, chips: ["Guía de campo", "Mamíferos", "Guías regionales"] });
        return out;
      }
      if (has(t, I.english)) {
        const f = byH["guia-field-guide-to-the-birds-of-colombia"]; S.product = f.handle;
        out.push({ text: `¡Sí la tenemos! 🇬🇧 ${P1(f)}: la misma referencia (≈2.100 especies, +5.000 ilustraciones) escrita en inglés. Y si es para regalar a alguien de afuera, **Las Aves Más Hermosas** y **Aves Silvestres** traen textos en español e inglés.`, products: [f, byH["libros-las-aves-mas-hermosas-de-colombia"]], chips: ctaChips(f) });
        return out;
      }
      if (has(t, I.invoice)) { out.push({ text: `Sí, emitimos **factura electrónica** a persona natural o empresa (NIT). En el pago marcas “Necesito factura” y escribes razón social, NIT y correo. ¿Es para una compra corporativa?`, chips: ["Sí, para empresa", "No, es personal"] }); return out; }
      if (has(t, I.wholesale)) { out.push({ text: `¡Qué bien! 🙌 Para colegios, universidades, librerías y compras por cantidad manejamos **condiciones especiales**. Te paso con el área comercial para cotizarte. ¿Cuántas unidades y de qué títulos más o menos?`, cta: "wa" }); return out; }
      if (has(t, I.tours)) { out.push({ text: `Las salidas de avistamiento las organiza **Ensifera Nature** en Cali (tienen 4,9★ en Google 🐦). Para fechas y disponibilidad te conecto con el equipo. Mientras tanto, la **Guía de las Aves del Occidente Colombiano** es perfecta para llevar al tour.`, products: [byH["guia-aves-occidente-colombiano"]], cta: "wa" }); return out; }
      if (has(t, I.store) && !has(t, I.shipping)) { out.push({ text: `Nuestra tienda física es **${B.store.label}** 📍\nHorario: ${B.hours}.\nTambién puedes comprar aquí y **recogerlo en tienda** en 2 horas, sin costo. ¿Te queda cerca?`, chips: ["Sí, lo recojo", "Prefiero envío a domicilio"] }); return out; }
      if (has(t, I.shipping) || (city && !region)) {
        if (!S.city) { out.push({ text: `¡Enviamos a toda Colombia! 🚚 ${P.freeShippingNote}; a otros municipios tiene un pequeño recargo.\n¿A qué ciudad o municipio te lo enviaríamos? Así te digo el costo y el tiempo exactos.`, chips: ["Bogotá", "Medellín", "Cali", "Otro municipio"] }); return out; }
        out.push({ text: `${shipLine()} 🚚 Te llega con número de guía por WhatsApp.${cur ? `\n¿Te envío ${P1(cur)} a ${S.city}?` : "\n¿Qué te gustaría recibir?"}`, chips: cur ? ctaChips(cur) : ["Ver más vendidos", "Es un regalo"] });
        return out;
      }
      if (has(t, I.payment)) {
        out.push({ text: `Puedes pagar como te quede más cómodo 💳\n• Tarjeta crédito/débito\n• PSE\n• Nequi / Bancolombia\n• Transferencia Bancolombia o **Llave (Bre-B)**\n• **A cuotas con Addi**\n• **Contra entrega** en ciudades principales\nTodo por pasarela segura. ¿Con cuál te gustaría?`, chips: ["Contra entrega", "A cuotas", "Tarjeta o PSE"] });
        return out;
      }
      if (has(t, I.binos)) {
        S.persona = S.persona || "campo";
        const lst = /nino|nina|hijo|hija/.test(t) ? ["binoculares-aurosports-10x25"] : /mejorar|profesional|mejor|vortex/.test(t) ? ["binoculares-vortex-optics-triumph-hd-10-42", "binoculares-vortex-diamondback-hd-8-42"] : ["binoculares-megrezo-10-42", "binoculares-vortex-optics-triumph-hd-10-42", "binoculares-aurosports-10x25"];
        out.push({ text: `Te lo explico fácil 🔭\n• **Para empezar:** Megrezo 10×42 (${fmt(byH["binoculares-megrezo-10-42"].price)}) con soporte para celular.\n• **Calidad/precio:** Vortex Triumph HD 10×42 (${fmt(byH["binoculares-vortex-optics-triumph-hd-10-42"].price)}), óptica HD, impermeables y **garantía Vortex de por vida**.\n• **Para niños:** Aurosports 10×25, livianos y de bolsillo.\n¿Para quién son y cada cuánto saldrías a pajarear?`, products: lst.map((h) => byH[h]) });
        return out;
      }
      if (/(contiene|trae|tiene|incluye|estan).*(andes|regional|region)|(andes|regional).*(contiene|trae|incluye)/.test(t)) {
        const g = byH["guia-de-campo-aves-de-colombia"]; S.product = g.handle;
        out.push({ text: `¡Sí! 🙌 La **Guía de campo de las Aves de Colombia** trae **todas las aves del país** (~2.100 especies), incluidas todas las de la guía de los Andes y las demás regionales.\nLa diferencia: las regionales son más livianas para la mochila; la nacional es la referencia completa.${giftL(g)}\n¿A qué ciudad te la enviamos? 😊`, products: [g], chips: ctaChips(g) });
        return out;
      }
      if (region) {
        const g = byH[region.guide]; S.product = g.handle;
        const extra = region.cartilla[0] && byH[region.cartilla[0]];
        out.push({ text: `¡${region.name} es espectacular para pajarear! 🌿 Para esa zona te recomiendo ${P1(g)}: ${g.desc.split("\n")[0].trim().replace(/\.$/, "").replace(/^Una guía de campo con/, "trae")}. Es liviana para la mochila.${extra ? `\nSi vas con niños, súmale la ${extra.title} (${fmt(extra.price)}).` : ""}\n¿La quieres sola o en combo con la libreta de campo?`, products: [g, extra].filter(Boolean), chips: ["Sola", "En combo", "Quiero la guía nacional completa"] });
        return out;
      }
      if (/combo|combos|en combo/.test(t)) {
        const base = cur || byH["guia-de-campo-aves-de-colombia"];
        const c = (KB[base.handle]?.combo || ["accesorios-libreta-notas-pajarear-campo"]).map((h) => byH[h]).filter(Boolean).slice(0, 2);
        const tot = base.price + c.reduce((a, p) => a + p.price * (1 - P.comboDiscount), 0);
        out.push({ text: `Así quedaría tu combo con ${P1(base)} 🎁\n${c.map((p) => `+ ${p.title}: ~~${fmt(p.price)}~~ **${fmt(p.price * (1 - P.comboDiscount))}**`).join("\n")}\n**Total: ${fmt(tot)}**${S.city ? " · " + shipLine() : " · envío incluido a ciudades principales"}\n¿Te lo armo?`, products: c, chips: ["Sí, arma el combo", "Solo el principal"], action: null });
        S.pendingCombo = [base.handle, ...c.map((p) => p.handle)];
        return out;
      }
      if (/si,? arma el combo/.test(t) && S.pendingCombo) {
        out.push({ text: `¡Listo! Armé tu combo en el carrito 🛒✨ ¿Vamos a pagar?`, action: { type: "combo", handles: S.pendingCombo }, chips: ["Ir a pagar", "Seguir viendo"] });
        return out;
      }
      if (has(t, I.compare) && !prods[0]) {
        out.push({ text: `¡Con gusto te ayudo a decidir! Dime para qué lo quieres y te digo cuál es el indicado:`, chips: ["Identificar aves en campo", "Regalo especial", "Para la sala", "Para niños", "Mamíferos"] });
        return out;
      }
      if (has(t, I.gift)) {
        S.persona = "regalo";
        const who = (t.match(/\b(papa|mama|padre|madre|esposo|esposa|novio|novia|amigo|amiga|abuelo|abuela|jefe|hijo|hija)\b/) || [])[1];
        const list = recommend("regalo", S.budget);
        out.push({ text: `¡Qué lindo detalle${who ? ` para tu ${ACC[who] || who}` : ""}! 🎁 Un libro de Ensifera es de esos regalos que se quedan para siempre en la sala.\nEstos son los que más se regalan:\n• **Las Aves Más Hermosas de Colombia**: ~1.000 fotos, pasta dura de lujo. El que más impresiona.\n• **Mamíferos de Colombia**: la primera guía ilustrada del país, para el curioso de la naturaleza.\n• **Mariposas Andinas**: gran formato, Colombia es N.º 1 en mariposas del mundo.\nLo enviamos con **empaque de regalo y tu mensaje en una tarjeta**. ¿A la persona le gusta más salir al campo o tener cosas bonitas en casa?`, products: list, chips: ["Le gusta el campo", "Cosas bonitas para la casa", "Es un niño"] });
        return out;
      }
      if (has(t, I.kids)) {
        S.persona = "ninos";
        out.push({ text: `¡Me encanta! 🖍️ Para niños funcionan muy bien:\n• **Cartillas para colorear** (${fmt(24800)} c/u): 16 especies por región con QR. Llevando 3 queda un regalo económico y súper educativo.\n• **Binoculares Aurosports 10×25**: livianos y de bolsillo.\n• **Libreta de campo** para que anote sus avistamientos.\n¿Qué edad tiene?`, products: recommend("ninos"), chips: ["Menos de 7 años", "7 a 12 años", "Adolescente"] });
        return out;
      }
      if (has(t, I.decor)) { S.persona = "decorar"; out.push({ text: `Para lucirse en la sala o la biblioteca, nada como nuestros **libros de gran formato** ✨ Pasta dura, papel premium y fotografía de clase mundial:`, products: recommend("decorar", S.budget), chips: ["¿Cuál es el más vendido?", "¿Hacen empaque de regalo?"] }); return out; }
      if (has(t, I.science)) { S.persona = "ciencia"; const m = byH["guia-ilustrada-de-los-mamiferos-de-colombia"]; out.push({ text: `¡Qué bueno tener a alguien de ciencia por aquí! 🔬 Para trabajo técnico te recomiendo:\n• **Mamíferos de Colombia**: 553 especies, 13 órdenes, mapas y estado de conservación (IUCN, MinAmbiente, CITES).\n• **Guía de campo de Aves**: taxonomía eBird/Clements y ~2.000 mapas.\n¿En qué grupo trabajas?`, products: [m, byH["guia-de-campo-aves-de-colombia"]], chips: ["Aves", "Mamíferos", "Monitoreo con cámaras trampa"] }); return out; }
      if (has(t, I.field) || /voy a empezar|empezar|principiante/.test(t)) {
        S.persona = "campo";
        out.push({ text: `¡Bienvenido al mundo del pajareo! 🐦 El kit con el que empieza la mayoría:\n1. **Guía de campo de las Aves de Colombia**, la referencia #1 (35.000 vendidas).\n2. **Binoculares Megrezo 10×42**, ideales para comenzar.\n3. **Libreta de campo** para tus registros.\nSi vas a una región puntual, una guía regional ($64.800–$69.800) es más liviana. ¿Dónde vas a pajarear?`, products: recommend("campo", S.budget), chips: ["Andes", "Caribe", "Amazonía", "Por todo el país"] });
        return out;
      }
      if (prods[0] && !budget) { /* la mención de producto manda: se atiende más abajo */ }
      else if (/hasta \$?100|100 mil|100k/.test(t) || (budget && budget <= 120000)) { const l = recommend(S.persona || "campo", S.budget || 100000); out.push({ text: `¡Perfecto! Con ${fmt(budget || 100000)} hay opciones muy buenas 👌`, products: l, chips: ["Ver combos", "¿Cuánto demora el envío?"] }); return out; }
      else if (/hasta \$?250|250 mil/.test(t) || (budget && budget <= 300000)) { const l = recommend(S.persona || "regalo", S.budget || 250000); out.push({ text: `¡Genial! Con ${fmt(budget || 250000)} puedes llevar verdaderas joyas 💎`, products: l, chips: ["¿Cuál me recomiendas?", "¿Tienen empaque de regalo?"] }); return out; }
      else if (budget) { out.push({ text: `¡Perfecto! Con ese presupuesto te recomiendo lo mejor de la casa ✨`, products: recommend(S.persona || "regalo", budget), chips: ["Arma un combo", "¿Cuánto demora el envío?"] }); return out; }
      if (/sin limite|lo mejor/.test(t)) { out.push({ text: `Entonces te muestro lo más especial de la casa ✨`, products: [byH["libros-las-aves-mas-hermosas-de-colombia"], byH["guia-de-campo-aves-de-colombia"], byH["binoculares-vortex-optics-triumph-hd-10-42"]], chips: ["Arma un combo", "¿Cuál es el más vendido?"] }); return out; }
      if (/mas vendido|favorit|recomiendas|cual me recomiendas/.test(t)) { const g = byH["guia-de-campo-aves-de-colombia"]; S.product = g.handle; out.push({ text: `El más vendido de la historia de Ensifera es la **Guía de campo de las Aves de Colombia**: +35.000 ejemplares y está entre las 25 mejores guías de aves del mundo 🏆. Para regalo, el favorito es **Las Aves Más Hermosas de Colombia**.`, products: [g, byH["libros-las-aves-mas-hermosas-de-colombia"]], chips: ctaChips(g) }); return out; }
      if (has(t, I.price) && cur) {
        out.push({ text: `${P1(cur)} 💚${giftL(cur)}\n${shipLine()}\nPuedes pagar con tarjeta, PSE, Nequi, transferencia Bancolombia o Llave. ${S.city ? "¿Te envío los datos para pagar y separamos tu pedido hoy? 😊" : "¿Desde qué ciudad nos escribes? 😊"}`, products: [cur], chips: ctaChips(cur) });
        return out;
      }
      if (prods[0]) {
        const p = prods[0], k = KB[p.handle];
        out.push({ text: `${P1(p)}\n${k ? k.hook + "\n" + k.bullets.slice(0, 4).map((b) => "• " + b).join("\n") : p.desc.split("\n").slice(0, 2).join(" ").slice(0, 260)}\n${giftL(p)}\n${shipLine()} ${S.city ? "¿Es para ti o para regalar?" : "¿Desde qué ciudad nos escribes? 😊"}`, products: [p], chips: ctaChips(p) });
        askCaptureIfNeeded(out);
        return out;
      }
      if (has(t, I.buy)) {
        if (cur) out.push({ text: `¡Excelente elección${nm()}! 🎉 ${P1(cur)}.\n${shipLine()}\n${channel === "web" ? "¿Lo agregamos y te llevo al pago seguro?" : "¿Te envío el link de pago o prefieres pagar contra entrega?"}`, products: [cur], chips: ctaChips(cur) });
        else out.push({ text: `¡Me encanta! ¿Cuál producto te gustaría llevar? Escríbeme el nombre o elige uno:`, products: [byH["guia-de-campo-aves-de-colombia"], byH["libros-las-aves-mas-hermosas-de-colombia"], byH["guia-ilustrada-de-los-mamiferos-de-colombia"]] });
        return out;
      }
      if (/le gusta el campo/.test(t)) { out.push({ text: `Entonces va a amar la **Guía de campo** o la de **Mamíferos** 📗 Son libros que se usan, no solo se miran.`, products: [byH["guia-de-campo-aves-de-colombia"], byH["guia-ilustrada-de-los-mamiferos-de-colombia"]], chips: ["Guía de aves", "Mamíferos", "Ver combos"] }); return out; }
      if (/cosas bonitas|para la casa/.test(t)) { out.push({ text: `Entonces **Las Aves Más Hermosas de Colombia** es la apuesta segura ✨ Gran formato, ~1.000 fotos y pasta dura de lujo. Es nuestro regalo estrella.`, products: [byH["libros-las-aves-mas-hermosas-de-colombia"], byH["libros-mariposas-andinas-de-colombia"]], chips: ctaChips(byH["libros-las-aves-mas-hermosas-de-colombia"]) }); return out; }
      if (/es para mi/.test(t)) { out.push({ text: `¡Qué bien! ¿Ya pajareas o estás empezando? Así te digo si te conviene la nacional completa o una regional más liviana.`, chips: ["Ya pajareo", "Estoy empezando", "Voy de viaje a una región"] }); return out; }
      if (has(t, I.thanks)) { out.push({ text: pick("thx", [`¡Con mucho gusto${nm()}! 💚 ¿Te ayudo con algo más o seguimos con tu pedido?`, `¡A ti! 🐦 Aquí estoy si te surge cualquier duda.`]), chips: ["Ir a pagar", "Tengo otra duda"] }); return out; }
      if (has(t, I.greet)) { out.push(...welcome()); return out; }
      if (nameM && S.name) { out.push({ text: `¡Mucho gusto, ${S.name}! 😊 ${cur ? `Sigamos con ${P1(cur)}: ¿te resuelvo algo más o te lo separo?` : "¿Qué estás buscando hoy: algo para ti o un regalo?"}`, chips: cur ? ctaChips(cur) : ["Es para mí", "Es un regalo", "Para niños"] }); return out; }
      if (has(t, I.yes) && cur) { out.push({ text: `¡Perfecto! ${P1(cur)} ${shipLine()}`, products: [cur], chips: ctaChips(cur) }); return out; }
      if (has(t, I.no)) { out.push({ text: `¡Sin problema! ¿Hay algo más que te gustaría saber? Puedo contarte de envíos, pagos o ayudarte a comparar.`, chips: ["Envíos", "Medios de pago", "Comparar opciones"] }); return out; }
      if (/otra duda|tengo una pregunta/.test(t)) { out.push({ text: `¡Claro! Pregúntame lo que quieras: envíos, pagos, qué libro elegir, diferencias entre guías… 😊` }); return out; }

      out.push({ text: pick("fallback", [`Mmm, quiero asegurarme de entenderte bien${nm()} 🤔 ¿Me cuentas si buscas una guía para identificar aves, un libro para regalar o algo para niños?`, `¡Buena pregunta! Para no darte una respuesta a medias, ¿me das un poco más de detalle? También puedo pasarte con un asesor del equipo.`]), chips: ["Guía para identificar", "Libro para regalar", "Para niños", "Hablar con un asesor"] });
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
