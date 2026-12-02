/* ==========================================================================
   Ensifera CRM · preview de captación y recaptación (Click to WhatsApp + Click a web)
   ========================================================================== */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const T = window.ENS_TRACK, CAT = window.CATALOG, byH = Object.fromEntries(CAT.map((p) => [p.handle, p]));
  const fmt = (n) => "$" + Math.round(n).toLocaleString("es-CO");
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const md = (s) => esc(s).replace(/~~(.+?)~~/g, "<s>$1</s>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
  const img = (h) => `assets/img/p/${h}-0-s.webp`;
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "ahora" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };
  let toastT; const toast = (t) => { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 2400); };

  const STAGES = [
    ["nuevo", "Nuevo · anuncio", "b"], ["conversando", "Conversando", "g"], ["cotizado", "Cotizado / link enviado", "y"],
    ["checkout", "Checkout iniciado", "y"], ["pago_fallido", "Pago fallido", "r"], ["recaptar", "En recaptación", "r"], ["venta", "Venta ✔", "g"],
  ];
  const H = 3600e3, D = 24 * H, now = Date.now();
  /* Leads de ejemplo (datos ficticios) basados en los productos y campañas reales de Ensifera */
  const DEMO = [
    { id: "L-1042", name: "Mariana R.", city: "Medellín", stage: "recaptar", via: "Click to WhatsApp", campaign: "WPP/ENS/EDIT", ad: "Mamíferos 4:5 · “Colombia es más que aves”", labels: ["seguimiento"], product: "guia-ilustrada-de-los-mamiferos-de-colombia", value: 199800, score: 72, agent: "Sede Medellín", last: now - 2 * D, objection: "Precio (“lo voy a pensar”)", next: "D+2: plantilla con combo y pago a cuotas", seq: "A", step: 5 },
    { id: "L-1051", name: "Diana G.", city: "—", stage: "pago_fallido", via: "Click to WhatsApp", campaign: "GCAVCOL2/REEL/DIC", ad: "Reel “¿Listo para pajarear?”", product: "guia-de-campo-aves-de-colombia", value: 199800, score: 70, agent: "Yuli P.", last: now - 2 * H, objection: "Pago por transferencia pendiente", next: "Enviar link de pago (PSE/tarjeta) en vez de esperar pantallazo", seq: "B", step: 2 },
    { id: "L-1043", name: "Jorge P.", city: "Bogotá, D.C.", stage: "pago_fallido", via: "Click a web (Meta)", campaign: "VENTAS/ENS/CATALOGO", ad: "Carrusel catálogo · Aves Más Hermosas", product: "libros-las-aves-mas-hermosas-de-colombia", value: 349800, score: 88, agent: "Ensi (auto)", last: now - 3 * H, objection: "Rechazo de tarjeta", next: "T+4 h: ofrecer PSE o contra entrega", seq: "B", step: 2 },
    { id: "L-1044", name: "Luisa F.", city: "Cali", stage: "conversando", via: "Click to WhatsApp", campaign: "WPP/ENS/EDIT", ad: "Mariposas 4:5 · “Mariposas que parecen imposibles”", product: "libros-mariposas-andinas-de-colombia", value: 249800, score: 64, agent: "Ensi → Yuli P.", last: now - 25 * 60e3, objection: "Regalo de Navidad, duda de gusto", next: "Responder en < 5 min · sugerir empaque regalo", seq: "A", step: 1 },
    { id: "L-1045", name: "Felipe G.", city: "Pereira", stage: "recaptar", via: "Click to WhatsApp", campaign: "WPP/ENS/EDIT", ad: "Guía de campo · “La guía que no puede faltar”", product: "guia-de-campo-aves-de-colombia", value: 219800, score: 58, agent: "Sergio Q.", last: now - 7 * D, objection: "“Ya uso Merlin en el celular”", next: "D+7: contenido de valor (video UGC)", seq: "A", step: 7 },
    { id: "L-1046", name: "Sandra V.", city: "Barranquilla", stage: "cotizado", via: "Click to WhatsApp", campaign: "WPP/ENS/EDIT", ad: "Guías regionales · “Una guía para cada región”", product: "guia-aves-caribe-colombiano", value: 117120, score: 81, agent: "Laura L.", last: now - 5 * H, objection: "—", next: "Recordar link de pago antes de cerrar ventana 24 h", seq: "A", step: 4 },
    { id: "L-1047", name: "Camila T.", city: "Pereira", stage: "venta", via: "Click to WhatsApp", campaign: "WPP/ENS/EDIT", ad: "Guía de campo", product: "guia-de-campo-aves-de-colombia", value: 242120, score: 95, agent: "Ensi (auto)", last: now - 1 * D, objection: "—", next: "Postventa D+3: pedir reseña en Google", seq: "C", step: 1 },
    { id: "L-1048", name: "Visitante #4821", city: "Envigado", stage: "nuevo", via: "Click a web (Meta)", campaign: "VENTAS/ENS/OPTICA", ad: "Binoculares · “El kit del observador”", product: "binoculares-vortex-optics-triumph-hd-10-42", value: 1118362, score: 41, agent: "—", last: now - 40 * 60e3, objection: "Sin datos de contacto", next: "Remarketing catálogo (DPA) 7 días", seq: "B", step: 0, anon: true },
    { id: "L-1049", name: "Ricardo O.", city: "Bucaramanga", stage: "recaptar", via: "Click to WhatsApp", campaign: "WPP/ENS/SOUV", ad: "Souvenirs · “Detalles con causa”", product: "libros-aves-silvestres-de-colombia", value: 249800, score: 33, agent: "Carolina G.", last: now - 29 * D, objection: "Sin respuesta", next: "D+30: reactivación + audiencia personalizada", seq: "A", step: 9 },
    { id: "L-1050", name: "Paula M.", city: "Palmira", stage: "checkout", via: "Chat web (Ensi)", campaign: "orgánico", ad: "—", product: "cartilla-colorear-aves-valle-cauca", value: 74400, score: 77, agent: "Ensi (auto)", last: now - 50 * 60e3, objection: "—", next: "T+30 min: plantilla carrito abandonado", seq: "B", step: 1 },
  ];
  const STAGE_OF_LIVE = { nuevo: "nuevo", conversando: "conversando", checkout: "checkout", carrito_guardado: "checkout", pago_fallido: "pago_fallido", venta: "venta" };
  function liveLead() {
    const l = T.lead(), evs = T.events();
    if (!l && !evs.length) return null;
    const viewed = evs.filter((e) => e.type === "view_product").map((e) => e.data.handle);
    const prod = (l && l.cart && l.cart[0]) || viewed[viewed.length - 1] || "guia-de-campo-aves-de-colombia";
    const src = (l && l.source) || T.source;
    return {
      id: l ? l.id : "L-TU", live: true, name: (l && l.name) || "Tú (sesión en vivo)", city: (l && l.city) || "—",
      stage: l ? STAGE_OF_LIVE[l.stage] || "conversando" : evs.some((e) => e.type === "add_to_cart") ? "checkout" : "nuevo",
      via: (l && l.via) || src.channel, campaign: src.utm_campaign || "—", ad: src.utm_content || "—", product: prod, value: (l && l.value) || (byH[prod] ? byH[prod].price : 0),
      score: Math.min(99, 20 + evs.length * 3 + (l && l.phone ? 25 : 0) + (evs.some((e) => e.type === "begin_checkout") ? 20 : 0)),
      agent: "Ensi (auto)", last: evs.length ? evs[evs.length - 1].t : Date.now(), objection: evs.some((e) => e.type === "payment_failed") ? "Pago rechazado" : "—",
      next: l && l.stage === "venta" ? "Postventa: confirmación + reseña Google D+3" : l && l.phone ? "Recuperación por WhatsApp si no paga en 30 min" : "Capturar WhatsApp (exit-intent / Ensi)",
      phone: l && l.phone, email: l && l.email, seq: src.channel === "Click to WhatsApp" ? "A" : "B", evs, src,
    };
  }
  const allLeads = () => { const lv = liveLead(); return lv ? [lv, ...DEMO] : DEMO; };
  let selected = "L-1042";

  /* ---------------- RESUMEN ---------------- */
  function vResumen() {
    const BL = window.BASELINE, days = BL.days;
    const convs = days.reduce((a, d) => a + d.convs, 0), spend = days.reduce((a, d) => a + d.spendCOP, 0), sales = days.reduce((a, d) => a + d.sales, 0);
    const salesN = days.filter((d) => d.sales).length;
    const cpc = spend / convs, convRate = salesN / convs, monthConvs = Math.round((convs / days.length) * 30);
    const target = 0.05, ticket = 220000;
    const leads = allLeads();
    const steps = [["Conversaciones iniciadas", 100, 100], ["Respondidas en < 5 min", 55, 100], ["Calificadas (producto + ciudad)", 35, 72], ["Link de pago / cotización enviada", 12, 38], ["Ventas", +(convRate * 100).toFixed(1), target * 100]];
    return `<div class="head fade"><div><h1>Resumen comercial</h1><p>Línea base <b>real</b> tomada de los reportes diarios de pauta (${esc(BL.period)}) frente a la meta con <b>Ensi + CRM + secuencias de recaptación</b>.</p></div><span class="pill y">Proyecciones = ESTIMADO, validar con datos de Mercately</span></div>
    <div class="grid4 fade">
      <div class="card kpi"><small>Conversaciones / día</small><b>${(convs / days.length).toFixed(0)}</b><span class="delta">≈ ${monthConvs} al mes desde anuncios</span></div>
      <div class="card kpi"><small>Costo por conversación</small><b>${fmt(cpc)}</b><span class="delta up">Barato: el cuello de botella no es la pauta</span></div>
      <div class="card kpi"><small>Ventas registradas</small><b>${salesN} de ${convs}</b><span class="delta down">${(convRate * 100).toFixed(1)}% de conversión en los reportes</span></div>
      <div class="card kpi"><small>Meta con el sistema</small><b>${(target * 100).toFixed(0)}%</b><span class="delta up">≈ ${Math.round(monthConvs * target)} ventas/mes · ${fmt(monthConvs * target * ticket)}</span></div>
    </div>
    <div class="grid2">
      <div class="card fade"><h3>Embudo: hoy vs. con Ensi + recaptación</h3>
        <div class="legend"><span><i style="background:#C9D3CC"></i>Hoy (reportes + estimado)</span><span><i style="background:var(--leaf)"></i>Meta con el sistema</span></div>
        <div class="funnel">${steps.map(([l, a, b]) => `<div class="fstep"><span>${l}</span><div><div class="fbar" style="margin-bottom:4px"><i class="a" style="width:0" data-w="${a}"></i><span>${a}%</span></div><div class="fbar"><i class="b" style="width:0" data-w="${b}"></i><span>${b}%</span></div></div><b style="text-align:right">${a === b ? "—" : "×" + (b / Math.max(a, 0.1)).toFixed(1)}</b></div>`).join("")}</div>
        <p class="note">Hoy: “ventas” = ventas registradas en los 4 reportes revisados (07, 10, 17 y 26 de julio). Las etapas intermedias de hoy son estimadas: los reportes no separan respuesta, calificación ni cotización. El CRM las medirá desde el día 1.</p>
      </div>
      <div class="card fade"><h3>Dónde se pierde la venta hoy <span class="pill g">visto en la bandeja real</span></h3><div class="list">${(window.ADVISOR_INSIGHTS?.frictions || []).map((f) => `<div class="li">🔎<span><b>${esc(f)}</b><small>Fuente: Meta Business Suite, 1-dic-2026</small></span></div>`).join("")}
        <div class="li">⏱️<span><b>Respuesta lenta fuera de horario</b><small>Pauta activa 24/7, asesores L–V 8–18 y fines de semana hasta las 14:00. Ensi responde en segundos, siempre.</small></span></div>
        <div class="li">🧭<span><b>8 agentes / sedes atendiendo la misma línea</b><small>Sin asignación por ciudad ni historial único. El CRM asigna por sede y guarda todo el contexto.</small></span></div>
        <div class="li">🔁<span><b>Sin seguimiento estructurado</b><small>El lead que no compra en la primera charla se enfría. La secuencia lo toca 7 veces en 30 días sin ser invasiva.</small></span></div>
        <div class="li">🛒<span><b>La web no captura ni recupera</b><small>ensifera.co no pide WhatsApp ni recupera carritos. El nuevo checkout captura el celular en el paso 1.</small></span></div>
      </div></div>
    </div>
    <div class="grid2">
      <div class="card fade"><h3>Leads activos ahora</h3><div class="list">${leads.slice(0, 6).map((l) => leadRow(l)).join("")}</div><div class="btn-row"><button class="btn btn-p" data-go="pipeline">Ver pipeline completo</button></div></div>
      <div class="card fade"><h3>Pauta → CRM (atribución)</h3><table><tr><th>Campaña real</th><th>Tipo</th><th>Qué hace el CRM</th></tr>
        <tr><td>WPP/ENS/EDIT</td><td><span class="pill pw">Click to WhatsApp</span></td><td>Guarda anuncio + ctwa_clid, Ensi responde y califica, secuencia A</td></tr>
        <tr><td>WPP/ENS/SOUV · TOUR</td><td><span class="pill pw">Click to WhatsApp</span></td><td>Etiqueta línea de negocio y asigna a la sede</td></tr>
        <tr><td>NC / Mariposas · Valle / WP</td><td><span class="pill b">Click a web</span></td><td>UTM + fbclid → Pixel + CAPI, captura celular en checkout, secuencia B</td></tr>
        <tr><td>Postventa</td><td><span class="pill g">Cliente</span></td><td>Pide reseña Google, cross-sell regional, referidos (secuencia C)</td></tr></table></div>
    </div>`;
  }
  function leadRow(l) {
    const st = STAGES.find((s) => s[0] === l.stage);
    return `<div class="li" style="cursor:pointer" data-lead="${l.id}"><span class="score" style="background:${l.score > 75 ? "var(--pine)" : l.score > 50 ? "var(--gold)" : "var(--red)"}">${l.score}</span><span style="flex:1"><b>${esc(l.name)} ${l.live ? '<span class="pill g">EN VIVO</span>' : ""}</b><small>${esc(byH[l.product]?.title || "")} · ${esc(l.city)}</small></span><span class="pill ${st[2]}">${st[1]}</span></div>`;
  }

  /* ---------------- PIPELINE ---------------- */
  function vPipeline() {
    const leads = allLeads();
    return `<div class="head fade"><div><h1>Pipeline de la línea principal</h1><p>Cada conversación de WhatsApp, chat web y checkout es un lead con etapa, valor, origen de pauta y siguiente acción. La tarjeta verde es <b>tu propia sesión</b> en la tienda.</p></div><a class="btn btn-l" href="index.html" target="_blank">Abrir la tienda en otra pestaña →</a></div>
    <div class="kanban fade">${STAGES.map(([k, label, c]) => { const ls = leads.filter((l) => l.stage === k); return `<div class="col"><h4>${label}<span>${ls.length}</span></h4>${ls.map((l) => `<div class="lc ${l.live ? "me" : ""}" data-lead="${l.id}"><div class="top"><span class="nm">${esc(l.name)}</span><span class="score" style="background:${l.score > 75 ? "var(--pine)" : l.score > 50 ? "var(--gold)" : "var(--red)"}">${l.score}</span></div><div style="display:flex;gap:8px;align-items:center"><img src="${img(l.product)}" width="34" height="34" style="border-radius:6px" alt=""><span>${esc(byH[l.product]?.title || "")}</span></div><div class="meta"><span class="pill ${l.via.includes("WhatsApp") ? "pw" : "b"}">${esc(l.via)}</span><span class="pill">${esc(l.city)}</span></div><div class="top"><span class="val">${fmt(l.value)}</span><small style="color:var(--muted)">${ago(l.last)}</small></div><div class="next">➜ ${esc(l.next)}</div></div>`).join("")}</div>`; }).join("")}</div>`;
  }

  /* ---------------- LEAD 360 ---------------- */
  const EV_LABEL = { page_view: "Visitó la tienda", persona_select: "Usó el selector “¿Para quién es?”", view_product: "Vio producto", add_to_cart: "Agregó al carrito", add_combo: "Agregó un combo", view_cart: "Abrió el carrito", begin_checkout: "Inició checkout", lead: "Dejó su WhatsApp", location_set: "Eligió municipio", shipping_set: "Completó datos de entrega", payment_attempt: "Intentó pagar", payment_failed: "Pago rechazado", purchase: "¡Compró!", chat_open: "Abrió chat con Ensi", chat_start: "Empezó a chatear con Ensi", chat_msg: "Escribió a Ensi", wa_click: "Pidió asesor por WhatsApp", region_select: "Buscó su región", region_view: "Vio guía regional", exit_intent: "Intentó salir (exit-intent)", search: "Buscó en la tienda", video_unmute: "Vio el video con sonido", remove_from_cart: "Quitó del carrito", add_payment_info: "Eligió medio de pago", ctwa_click: "Clic en anuncio Click to WhatsApp" };
  function demoTimeline(l) {
    const p = byH[l.product]; const t0 = l.last - 2 * D;
    const base = l.via.includes("WhatsApp") ? [
      ["ad", t0, `Clic en anuncio <b>${esc(l.ad)}</b> · campaña ${esc(l.campaign)}`],
      ["", t0 + 20e3, "Ensi respondió en 4 s y preguntó para quién es"],
      ["", t0 + 3 * 60e3, `Calificado: ${esc(p.title)} · ${esc(l.city)}`],
      ["warn", t0 + 9 * 60e3, `Objeción: ${esc(l.objection)}`],
      ["", t0 + 3 * H, `Asignado a ${esc(l.agent)} (sede por ciudad)`],
      ["", t0 + 22 * H, "Último mensaje libre antes de cerrar ventana 24 h (reseña Google)"],
    ] : [
      ["ad", t0, `Clic en anuncio <b>${esc(l.ad)}</b> → web (fbclid + UTM)`],
      ["", t0 + 60e3, `ViewContent · ${esc(p.title)}`],
      ["", t0 + 4 * 60e3, "AddToCart → InitiateCheckout"],
      ...(l.anon ? [["warn", t0 + 6 * 60e3, "Salió sin dejar datos → audiencia de remarketing"]] : [["", t0 + 5 * 60e3, "Dejó su celular en el paso 1 del checkout"], ["bad", t0 + 8 * 60e3, l.stage === "pago_fallido" ? "Pago rechazado por el banco" : "Abandonó en el paso de pago"]]),
    ];
    if (l.stage === "venta") base.push(["win", l.last, `Venta ${fmt(l.value)} ✔`]);
    return base.filter((x) => x[1] <= Date.now());
  }
  function vLead() {
    const l = allLeads().find((x) => x.id === selected) || allLeads()[0];
    const p = byH[l.product]; const st = STAGES.find((s) => s[0] === l.stage);
    const tl = l.live ? l.evs.slice(-18).map((e) => [e.type === "purchase" ? "win" : e.type === "payment_failed" ? "bad" : e.type === "lead" ? "warn" : "", e.t, `${EV_LABEL[e.type] || e.type}${e.data && e.data.title ? `: <b>${esc(e.data.title)}</b>` : ""}${e.data && e.data.city ? `: ${esc(e.data.city)}` : ""}${e.data && e.data.text ? `: “${esc(e.data.text)}”` : ""}`]) : demoTimeline(l);
    const chat = l.live ? JSON.parse(localStorage.getItem("ens_chat_v1") || "[]") : null;
    const combo = (window.KB[l.product]?.combo || []).slice(0, 2).map((h) => byH[h]).filter(Boolean);
    return `<div class="head fade"><div><h1>Lead 360 · ${esc(l.name)} ${l.live ? '<span class="pill g">EN VIVO · tu sesión</span>' : ""}</h1><p>Toda la historia del cliente en un solo lugar: de qué anuncio vino, qué vio, qué objetó y qué hacer ahora.</p></div>
      <select id="leadSel" style="padding:8px 12px;border-radius:10px;border:1.5px solid var(--line);font-weight:600">${allLeads().map((x) => `<option value="${x.id}" ${x.id === l.id ? "selected" : ""}>${esc(x.name)} · ${STAGES.find((s) => s[0] === x.stage)[1]}</option>`).join("")}</select></div>
    <div class="l360 fade">
      <div class="card prof"><div style="display:flex;gap:12px;align-items:center"><span class="ava">${esc(l.name[0])}</span><div><b style="font-size:1.05rem">${esc(l.name)}</b><br><span class="pill ${st[2]}">${st[1]}</span></div></div>
        <div class="kv"><span>WhatsApp</span><b>${esc(l.phone || (l.anon ? "— (anónimo)" : "+57 3•• ••• ••" + l.id.slice(-2)))}</b><span>Ciudad</span><b>${esc(l.city)}</b><span>Origen</span><b>${esc(l.via)}</b><span>Campaña</span><b>${esc(l.campaign)}</b><span>Anuncio</span><b>${esc(l.ad)}</b><span>Valor</span><b>${fmt(l.value)}</b><span>Asignado</span><b>${esc(l.agent)}</b><span>Score</span><b>${l.score}/100</b><span>Objeción</span><b>${esc(l.objection)}</b></div>
        <div style="display:flex;gap:10px;align-items:center;background:var(--paper);border-radius:12px;padding:8px"><img src="${img(l.product)}" width="54" height="54" style="border-radius:8px" alt=""><span style="font-size:.82rem"><b>${esc(p.title)}</b><br>${fmt(p.price)}</span></div>
        ${l.live && l.src ? `<div class="note">UTM: ${esc(l.src.utm_source)} / ${esc(l.src.utm_medium)} ${l.src.fbclid ? "· fbclid ✔" : ""} ${l.src.ctwa_clid ? "· ctwa_clid ✔" : ""}</div>` : ""}
      </div>
      <div class="card"><h3>Línea de tiempo</h3><div class="tl">${tl.map(([c, t, txt]) => `<div class="ti ${c}"><time>${new Date(t).toLocaleString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</time>${txt}</div>`).join("") || '<div class="note">Navega la tienda y vuelve: aquí aparece cada paso.</div>'}</div>
        ${chat && chat.length ? `<h3 style="margin-top:18px">Conversación con Ensi</h3><div class="wa" style="border-radius:14px;max-height:320px"><div class="wa-b">${chat.slice(-12).map((m) => `<div class="wb ${m.from === "user" ? "out" : "in"}">${md(m.text)}</div>`).join("")}</div></div>` : ""}
      </div>
      <div class="nba"><h3>⚡ Siguiente mejor acción</h3><p style="margin:0 0 10px">${esc(l.next)}</p>
        ${combo.length && l.stage !== "venta" ? `<p style="font-size:.82rem;color:#cfd8cf">Oferta sugerida: combo con ${combo.map((c) => esc(c.title)).join(" + ")} (−10% en complementos) y pago a cuotas o contra entrega.</p>` : ""}
        <div class="btn-row"><button class="btn btn-l" data-go="secuencia" data-seq="${l.seq || "A"}">Ver su secuencia de recaptación</button>${l.anon ? "" : `<button class="btn btn-w" data-toast="Plantilla enviada desde la línea principal (simulado)">Enviar plantilla WhatsApp</button>`}<button class="btn btn-g" data-toast="Asignado a la sede ${esc(l.city.includes("Cali") || l.city.includes("Palmira") ? "Cali/Palmira" : l.city.includes("Medell") ? "Medellín" : "Bogotá")} (simulado)">Asignar a asesor</button></div></div>
    </div>`;
  }

  /* ---------------- SECUENCIAS ---------------- */
  const prodMsg = (h) => ({ prod: h });
  const SEQ = {
    A: { title: "A · Click to WhatsApp que no compró", sub: "Cliente: Mariana R. · Anuncio “Mamíferos” · objeción de precio", steps: [
      { when: "0 s", sub: "Ventana 72 h gratis (CTWA)", h: "Respuesta inmediata de Ensi", p: "Saluda con el contexto del anuncio y hace UNA pregunta. Nada de menús robóticos.", tags: [["wa", "Mensaje libre"], ["g", "Automático"]], msgs: [{ day: "Martes" }, { in: 0, text: "¡Hola! Quiero más información sobre la guía de mamíferos 🐆", t: "7:42 p. m.", from: "c" }, { text: "¡Hola! 👋 Soy Ensi, de **Ensifera Editores** 🐦\nLa **Guía de los Mamíferos de Colombia** es la primera del país: **553 especies** 🐆\n¿Es para ti o es un regalo?", t: "7:42 p. m.", ...prodMsg("guia-ilustrada-de-los-mamiferos-de-colombia") }] },
      { when: "+2 min", sub: "Calificación", h: "Califica: para quién, ciudad, presupuesto", p: "Ensi detecta ciudad y arma la respuesta con envío y precio exactos.", tags: [["g", "Automático"]], msgs: [{ from: "c", text: "Es para mí, soy profe de biología en Medellín. ¿Cuánto vale?", t: "7:44 p. m." }, { text: "¡Qué bien, profe! 🔬 Ideal para clase: mapas, estado de conservación y las **64 endémicas**.\nVale **$199.800** y a **Medellín** llega gratis en 1 a 3 días.\n¿Te la separo?", t: "7:44 p. m." }] },
      { when: "+9 min", sub: "Objeción", h: "Manejo de objeción con empatía", p: "Valida, reencuadra el valor y da salidas: cuotas, contra entrega, combo. Termina con una pregunta.", tags: [["y", "Objeción: precio"]], msgs: [{ from: "c", text: "Uy está un poquito cara, déjame lo pienso y te aviso", t: "7:53 p. m." }, { text: "¡Claro, profe, con calma! 😊 Puedes pagarla **a cuotas** o **contra entrega**, y la usarás en clase por años.\n¿Te guardo una esta semana?", t: "7:53 p. m." }, { sys: "Lead marcado: objeción PRECIO · score 72 · asignado a Sede Medellín" }] },
      { when: "+3 h", sub: "Asesor humano", h: "El asesor de la sede toma la conversación", p: "Con todo el contexto en el CRM. Mensaje corto y personal (ideal: nota de voz de 15 s).", tags: [["b", "Humano"], ["wa", "Mensaje libre"]], msgs: [{ day: "Martes" }, { text: "Hola profe, soy Juliana de la sede Medellín 🙌 Vi que te interesó la guía de mamíferos. Si te sirve, te la llevo el jueves y la pagas al recibir. ¿Te queda bien en la mañana o en la tarde?", t: "10:51 p. m." }] },
      { when: "+22 h", sub: "Antes de cerrar 24 h", h: "Último mensaje libre: prueba social", p: "Reseña real de Google + foto real del interior. Sin presión.", tags: [["wa", "Mensaje libre"]], msgs: [{ day: "Miércoles" }, { img: "assets/img/p/guia-ilustrada-de-los-mamiferos-de-colombia-1-s.webp", text: "Te dejo una foto de cómo se ve por dentro 👆\nY lo que dicen de nosotros en Google (4,9★): “Su equipo se caracteriza por una auténtica pasión por compartir el extraordinario patrimonio natural de Colombia.”\nAquí sigo si te surge cualquier duda 💚", t: "5:30 p. m." }] },
      { when: "D+2", sub: "Plantilla · marketing", h: "Plantilla aprobada con botones rápidos", p: "Fuera de la ventana de 24 h solo se puede escribir con plantilla aprobada por Meta.", tags: [["y", "Plantilla HSM"], ["g", "Automático"]], msgs: [{ day: "Jueves" }, { tpl: "seguimiento_interes_v1", text: "Hola Mariana 👋 ¿Sigues pensando en la **Guía de los Mamíferos de Colombia**?\nEsta semana puedes llevarla en combo con la Cartilla de Mamíferos con **−10%** y pagarla a cuotas.", btns: ["Sí, envíame el link", "Tengo una duda", "Ya no me interesa"], t: "10:00 a. m." }, { from: "c", text: "Sí, envíame el link 🙌", t: "10:14 a. m." }, { text: "¡Genial! Aquí tienes tu link de pago seguro (tarjeta, PSE, Nequi o cuotas):\n👉 ensifera.co/checkout/mamiferos-combo\nTe llega a Medellín en 1 a 3 días hábiles 🚚", t: "10:14 a. m." }, { sys: "💳 Pago aprobado · $222.120 · Lead → VENTA · Evento Purchase enviado a Meta (CAPI)" }] },
      { when: "D+4", sub: "Si no respondió", h: "Incentivo: combo o cuotas", p: "Solo si D+2 no tuvo respuesta. Resuelve la objeción registrada (precio).", tags: [["y", "Plantilla HSM"]], msgs: [{ tpl: "objecion_precio_v1", text: "Hola Mariana, una idea para que la guía no se quede pendiente 💡 Puedes pagarla en **3 cuotas** o **contra entrega** en Medellín.", btns: ["Quiero pagar a cuotas", "Contra entrega"], t: "D+4 · 11:00 a. m." }] },
      { when: "D+7", sub: "Valor, no venta", h: "Contenido de valor", p: "Dato curioso + video UGC real. Mantiene la relación sin quemar la línea.", tags: [["y", "Plantilla HSM"]], msgs: [{ tpl: "contenido_valor_v1", img: "assets/video/guardian-poster.webp", text: "¿Sabías que Colombia tiene 64 mamíferos que no existen en ningún otro lugar del planeta? 🐾\nMira cómo un pequeño guardián usa su guía en el bosque.", btns: ["Ver el video"], t: "D+7 · 6:30 p. m." }] },
      { when: "D+14", sub: "Temporada", h: "Urgencia real de temporada", p: "Fecha límite de envío para Navidad (urgencia verdadera, no inventada).", tags: [["y", "Plantilla HSM"]], msgs: [{ tpl: "navidad_fecha_limite", text: "🎄 Para que llegue antes del 24, haz tu pedido antes del 18 de diciembre. ¿Te reservo la guía?", btns: ["Sí, resérvala", "Más adelante"], t: "D+14 · 9:00 a. m." }] },
      { when: "D+30", sub: "Cierre de ciclo", h: "Reactivación + remarketing", p: "Último toque. Si no responde: deja de escribir y pasa a audiencia personalizada de Meta (anuncios, no mensajes).", tags: [["r", "Fin de secuencia"]], msgs: [{ tpl: "reactivacion_v1", text: "Hola Mariana, te escribimos por última vez para no incomodarte 💚 Si algún día quieres la guía, aquí estaremos. Escribe SALIR si no quieres más mensajes.", btns: ["La quiero ahora", "SALIR"], t: "D+30 · 10:00 a. m." }, { sys: "Sin respuesta → lead a audiencia “WA interesados 30 d” para remarketing en Meta" }] },
    ] },
    B: { title: "B · Click a web con checkout abandonado", sub: "Cliente: Jorge P. · Carrusel de catálogo · pago rechazado", steps: [
      { when: "0 min", sub: "Pixel + CAPI", h: "Llega desde el anuncio y deja su celular", p: "UTM + fbclid quedan en el lead. El checkout pide el WhatsApp en el paso 1: aunque no pague, ya es recuperable.", tags: [["b", "ViewContent → InitiateCheckout"]], msgs: [{ sys: "🌐 Web · Jorge vio “Las Aves Más Hermosas”, agregó al carrito, dejó +57 3•• ••• ••43 y llegó al pago" }, { sys: "❌ Banco rechazó la tarjeta · evento payment_failed" }] },
      { when: "+30 min", sub: "Plantilla · utilidad", h: "Recuperación de carrito", p: "Foto del producto + link que restaura el carrito con sus datos.", tags: [["y", "Plantilla HSM"], ["g", "Automático"]], msgs: [{ day: "Hoy" }, { tpl: "carrito_pendiente_v2", img: "assets/img/p/libros-las-aves-mas-hermosas-de-colombia-0-s.webp", text: "Hola Jorge 👋 Tu pedido de **Las Aves Más Hermosas de Colombia** quedó a un paso. Guardamos tus datos para que termines en 1 clic.", btns: ["Terminar mi compra", "Tuve un problema con el pago"], t: "3:12 p. m." }] },
      { when: "+31 min", sub: "Respuesta", h: "Ensi resuelve el bloqueo", p: "Detecta el pago rechazado y ofrece alternativas en vez de insistir con lo mismo.", tags: [["g", "Automático"]], msgs: [{ from: "c", text: "Tuve un problema con el pago", t: "3:13 p. m." }, { text: "¡Uy, qué pena! Pasa seguido con algunos bancos 🙏 Tienes 3 opciones:\n1️⃣ Pagar por **PSE** directo desde tu banco\n2️⃣ **Nequi**\n3️⃣ **Contra entrega** en Bogotá\n¿Cuál prefieres?", t: "3:13 p. m." }, { from: "c", text: "Contra entrega mejor", t: "3:15 p. m." }, { text: "¡Listo, Jorge! Confirmado contra entrega 💚 Llega a Bogotá en 1 a 3 días hábiles con empaque protegido. Te aviso con el número de guía.", t: "3:15 p. m." }, { sys: "✅ Pedido contra entrega · $349.800 · Lead → VENTA" }] },
      { when: "+24 h", sub: "Si no respondió", h: "Segundo recordatorio + garantía", p: "WhatsApp + correo. Reseña real y garantía de cambio.", tags: [["y", "Plantilla HSM"], ["b", "Email"]], msgs: [{ tpl: "carrito_garantia_v1", text: "Jorge, tu libro sigue reservado ✨ Recuerda: si llega con cualquier defecto lo cambiamos sin costo, y puedes pagar al recibir.", btns: ["Terminar compra", "Hablar con asesor"], t: "+24 h" }] },
      { when: "D+1–7", sub: "Meta Ads", h: "Remarketing dinámico de catálogo", p: "Mientras tanto, el Pixel/CAPI lo mete en la audiencia “checkout 7 días” y Meta le muestra el mismo libro (anuncio dinámico).", tags: [["b", "Advantage+ catálogo"]], msgs: [{ sys: "📣 Jorge ve en Instagram un anuncio dinámico de “Las Aves Más Hermosas” con envío incluido" }] },
    ] },
    C: { title: "C · Postventa, reseñas y recompra", sub: "Cliente: Camila T. · compró la Guía de campo + libreta", steps: [
      { when: "0 min", sub: "Utilidad", h: "Confirmación inmediata", p: "Confirma pedido, total y tiempo de entrega.", tags: [["y", "Plantilla utilidad"]], msgs: [{ tpl: "pedido_confirmado", text: "¡Gracias, Camila! 🐦 Recibimos tu pedido **ENS-4821** por **$242.120**. Te avisamos cuando salga.", t: "9:10 a. m." }] },
      { when: "+1 día", sub: "Utilidad", h: "Despacho con número de guía", p: "Reduce el “¿y mi pedido?” que hoy satura la línea.", tags: [["y", "Plantilla utilidad"]], msgs: [{ tpl: "pedido_despachado", text: "📦 Tu pedido salió hoy con Servientrega. Guía: 2034 5567 8890. Llega a Pereira en 1 a 3 días hábiles.", btns: ["Rastrear envío"], t: "D+1" }] },
      { when: "D+3", sub: "Reputación", h: "Pide reseña en Google", p: "Clientes felices → más estrellas → más confianza en la web (cierra el ciclo).", tags: [["g", "Reseñas"]], msgs: [{ tpl: "resena_google", text: "¿Cómo te fue con tu guía, Camila? 💚 Si te gustó, una reseña en Google nos ayuda muchísimo a llegar a más amantes de las aves.", btns: ["Dejar reseña ⭐"], t: "D+3" }, { from: "c", text: "¡Me encantó! Ya la estrené en el Otún 😍", t: "D+3" }] },
      { when: "D+30", sub: "Recompra", h: "Cross-sell inteligente", p: "Según lo que compró: guía regional o mamíferos.", tags: [["y", "Plantilla HSM"]], msgs: [{ tpl: "crosssell_regional", text: "Camila, ¿vas a pajarear al Valle o al Chocó? 🌿 La **Guía de las Aves del Occidente Colombiano** es la compañera perfecta (más liviana para la mochila).", btns: ["Ver la guía", "No por ahora"], ...prodMsg("guia-aves-occidente-colombiano"), t: "D+30" }] },
      { when: "D+60", sub: "Referidos", h: "Programa de referidos", p: "Regalo para quien recomienda; el mejor cliente nuevo es el amigo de un cliente feliz.", tags: [["g", "Lealtad"]], msgs: [{ tpl: "referidos", text: "🎁 Comparte Ensifera con un amigo pajarero: él recibe envío prioritario y tú una cartilla de regalo en tu próxima compra.", btns: ["Compartir"], t: "D+60" }] },
    ] },
  };
  let seqId = "A", seqStep = -1, playing = false, playTok = 0;
  function vSecuencia() {
    const s = SEQ[seqId];
    return `<div class="head fade"><div><h1>Recaptación desde la línea principal</h1><p>Cómo la línea de WhatsApp busca al cliente potencial que dio clic en la pauta y no compró, sin quemar la línea ni sonar a robot. Dale ▶ o toca cualquier paso.</p></div></div>
    <div class="scen">${Object.entries(SEQ).map(([k, v]) => `<button data-seq="${k}" class="${k === seqId ? "on" : ""}">${v.title}</button>`).join("")}</div>
    <div class="seq fade">
      <div><p style="margin:0 0 10px;color:var(--ink-2)">${esc(s.sub)}</p>
        <div class="steps">${s.steps.map((st, i) => `<div class="st ${i === seqStep ? "on" : i < seqStep ? "done" : ""}" data-step="${i}"><div class="when">${st.when}<small>${st.sub}</small></div><div><h4>${st.h}</h4><p>${st.p}</p><div class="tags">${st.tags.map(([c, t]) => `<span class="pill ${c === "wa" ? "pw" : c}">${t}</span>`).join("")}</div></div></div>`).join("")}</div>
        <div class="card rules"><h3>Reglas de la secuencia</h3><ul>
          <li><b>Se detiene sola</b> si el cliente compra, responde (pasa a un asesor) o escribe SALIR.</li>
          <li><b>Ventana de 24 h:</b> mensajes libres solo dentro de ella; fuera, solo plantillas aprobadas por Meta. Los anuncios Click to WhatsApp abren una ventana gratuita de 72 h si se responde a tiempo.</li>
          <li><b>Máximo 1 mensaje por día</b>, en horario de 8:00 a 20:00, nunca domingos en la noche.</li>
          <li><b>Cada toque resuelve la objeción registrada</b> (precio → cuotas o combo; confianza → reseñas y contra entrega; regalo → empaque y fecha límite).</li>
          <li><b>Asignación por sede</b> según la ciudad (Cali/Palmira, Medellín, Bogotá) y relevo humano en menos de 3 h hábiles.</li>
        </ul></div>
      </div>
      <div><div class="phone"><div class="wa"><div class="wa-h"><img src="assets/img/ui/logo.webp" alt=""><div><b>Ensifera Editores ✔</b><small>Cuenta de empresa · línea principal</small></div></div><div class="wa-b" id="seqChat"></div></div></div>
        <div class="player"><button class="btn btn-p" id="seqPlay">${playing ? "⏸ Pausar" : "▶ Reproducir secuencia"}</button><button class="btn btn-g" id="seqNext">⏭ Siguiente paso</button><button class="btn btn-g" id="seqReset">↺</button></div></div>
    </div>`;
  }
  function bubble(m) {
    if (m.day) return `<div class="wa-day">${esc(m.day)}</div>`;
    if (m.sys) return `<div class="wa-sys">${esc(m.sys)}</div>`;
    const p = m.prod && byH[m.prod];
    return `<div class="wb ${m.from === "c" ? "out" : "in"}">${m.tpl ? `<span class="tpl">Plantilla · ${esc(m.tpl)}</span>` : ""}${m.img ? `<img src="${m.img}" alt="">` : ""}${md(m.text)}${p ? `<div class="prod"><img src="${img(p.handle)}" alt=""><span><b>${esc(p.title)}</b><br>${fmt(p.price)}</span></div>` : ""}<time>${esc(m.t || "")}</time>${m.btns ? `<div class="btns">${m.btns.map((b) => `<span>${esc(b)}</span>`).join("")}</div>` : ""}</div>`;
  }
  function renderSeqTo(i) {
    const s = SEQ[seqId], chat = $("#seqChat"); if (!chat) return;
    chat.innerHTML = s.steps.slice(0, i + 1).flatMap((st) => st.msgs).map(bubble).join("");
    chat.scrollTop = 1e6;
    $$(".st").forEach((el) => { const k = +el.dataset.step; el.className = "st " + (k === i ? "on" : k < i ? "done" : ""); });
  }
  async function playStep(i, tok) {
    const s = SEQ[seqId], chat = $("#seqChat"); if (!chat || !s.steps[i]) return false;
    seqStep = i; $$(".st").forEach((el) => { const k = +el.dataset.step; el.className = "st " + (k === i ? "on" : k < i ? "done" : ""); });
    $(`.st[data-step="${i}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    for (const m of s.steps[i].msgs) {
      if (tok !== playTok) return false;
      if (!m.day && !m.sys && m.from !== "c") { const ty = document.createElement("div"); ty.className = "wa-typing"; ty.innerHTML = "<i></i><i></i><i></i>"; chat.appendChild(ty); chat.scrollTop = 1e6; await wait(Math.min(1600, 500 + (m.text || "").length * 7)); ty.remove(); }
      else await wait(m.from === "c" ? 900 : 350);
      if (tok !== playTok) return false;
      chat.insertAdjacentHTML("beforeend", bubble(m)); chat.scrollTop = 1e6;
    }
    return true;
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function play() {
    const tok = ++playTok; playing = true; $("#seqPlay").textContent = "⏸ Pausar";
    if (seqStep >= SEQ[seqId].steps.length - 1) { seqStep = -1; $("#seqChat").innerHTML = ""; }
    for (let i = seqStep + 1; i < SEQ[seqId].steps.length; i++) { const ok = await playStep(i, tok); if (!ok) return; await wait(700); }
    playing = false; const b = $("#seqPlay"); if (b) b.textContent = "▶ Reproducir de nuevo";
  }
  function bindSecuencia() {
    renderSeqTo(seqStep);
    $$("[data-seq]").forEach((b) => b.onclick = () => { seqId = b.dataset.seq; seqStep = -1; playTok++; playing = false; render("secuencia"); });
    $$(".st").forEach((el) => el.onclick = () => { playTok++; playing = false; seqStep = +el.dataset.step; renderSeqTo(seqStep); $("#seqPlay").textContent = "▶ Reproducir"; });
    $("#seqPlay").onclick = () => { if (playing) { playTok++; playing = false; $("#seqPlay").textContent = "▶ Continuar"; } else play(); };
    $("#seqNext").onclick = async () => { playTok++; playing = false; const tok = ++playTok; await playStep(seqStep + 1, tok); };
    $("#seqReset").onclick = () => { playTok++; playing = false; seqStep = -1; renderSeqTo(-1); $("#seqPlay").textContent = "▶ Reproducir secuencia"; };
  }

  /* ---------------- SIMULADOR DE PAUTA ---------------- */
  const ADS = [
    // Anuncio real activo (vista previa de Meta): saludo automático + preguntas sugeridas
    { id: "guia", img: "assets/img/p/guia-de-campo-aves-de-colombia-0.webp", product: "guia-de-campo-aves-de-colombia", copy: "La guía que no puede faltar en tu salida de pajareo: ≈2.100 especies, +5.000 ilustraciones y ~2.000 mapas. 🐦", auto: "¡Hola! La Guía de Campo de las Aves de Colombia está en promoción por $199.800 (antes $219.800), con envío gratis a ciudades principales. ¿En qué ciudad te encuentras?", ice: ["Quiero comprar la guía", "¿El envío es gratis a mi ciudad?", "¿Qué medios de pago manejan?"] },
    { id: "mamiferos", img: "assets/img/ui/ad-mamiferos.webp", product: "guia-ilustrada-de-los-mamiferos-de-colombia", copy: "El jaguar, el tapir y el oso de anteojos comparten territorio en Colombia. Y por fin hay una guía colombiana para conocerlos a todos. 🐆", greet: "¡Hola! Quiero más información sobre la Guía de Mamíferos 🐆" },
    { id: "aves", img: "assets/img/ui/ad-aveshermosas.webp", product: "libros-las-aves-mas-hermosas-de-colombia", copy: "Algunas salas tienen cuadros. Las mejores tienen ~1.000 fotografías de las aves más hermosas de Colombia. ✨", greet: "Quiero el libro de las Aves más hermosas" },
    { id: "mariposas", img: "assets/img/ui/ad-mariposas.webp", product: "libros-mariposas-andinas-de-colombia", copy: "Colombia es el país N.º 1 en mariposas del mundo. Este libro te lleva a conocerlas en gran formato. 🦋", greet: "Hola, quiero info del libro de mariposas 🦋" },
  ];
  let adSel = 0, simEngine = null;
  function vSimulador() {
    const a = ADS[adSel];
    return `<div class="head fade"><div><h1>Simula la pauta</h1><p>Elige un anuncio real y haz lo que haría un cliente: <b>Enviar mensaje</b> (Click to WhatsApp) o <b>Comprar</b> (Click a web). El lead aparece en el Pipeline con su origen de pauta.</p></div></div>
    <div class="sim fade">
      <div><div class="ad-pick">${ADS.map((x, i) => `<button class="${i === adSel ? "on" : ""}" data-ad="${i}" aria-label="Anuncio ${x.id}"><img src="${x.img}" alt=""></button>`).join("")}</div>
        <div class="ig"><div class="ig-h"><img src="assets/img/ui/logo.webp" alt=""><div><b>ensiferaeditores</b><small>Publicidad</small></div></div>
          <div class="ig-img"><img src="${a.img}" alt="Anuncio real de Ensifera"></div>
          <div class="ig-cta"><span>Enviar mensaje de WhatsApp</span><button class="wa" id="ctwaBtn">Enviar mensaje</button></div>
          <div class="ig-cta"><span>ensifera.co</span><button id="webBtn">Comprar</button></div>
          <div class="ig-copy"><b>ensiferaeditores</b> ${esc(a.copy)}</div></div></div>
      <div style="display:grid;grid-template-columns:minmax(0,340px) 1fr;gap:20px;align-items:start" class="simgrid">
        <div class="phone"><div class="wa"><div class="wa-h"><img src="assets/img/ui/logo.webp" alt=""><div><b>Ensifera Editores ✔</b><small id="waStatus">toca “Enviar mensaje” en el anuncio</small></div></div><div class="wa-b" id="simChat"><div class="wa-sys">Los mensajes y llamadas están cifrados de extremo a extremo.</div></div><div class="wa-quick" id="simQuick"></div><form class="wa-f" id="simForm"><input id="simIn" placeholder="Escribe como si fueras el cliente…" disabled><button disabled>➤</button></form></div></div>
        <div class="card"><h3>Qué está pasando por detrás</h3><div class="tl" id="simLog"><div class="ti"><time>Esperando clic…</time>El anuncio usa la campaña real <b>WPP/ENS/EDIT</b>.</div></div>
          <div class="btn-row"><button class="btn btn-g" id="simSilence">⏱ Simular silencio: +10 min</button><button class="btn btn-l" data-go="pipeline">Ver en Pipeline</button></div></div>
      </div>
    </div>`;
  }
  function simLog(txt, cls = "") { const l = $("#simLog"); if (!l) return; l.insertAdjacentHTML("beforeend", `<div class="ti ${cls}"><time>${new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>${txt}</div>`); }
  async function simBot(text) {
    const sb = $("#simSilence"); if (sb) sb.textContent = "⏱ Simular silencio: +10 min"; // el cliente respondió: el ciclo de seguimientos se reinicia
    const chat = $("#simChat");
    chat.insertAdjacentHTML("beforeend", bubble({ from: "c", text, t: new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }) })); chat.scrollTop = 1e6;
    $("#simQuick").innerHTML = "";
    const out = simEngine.reply(text);
    for (const m of out) {
      const ty = document.createElement("div"); ty.className = "wa-typing"; ty.innerHTML = "<i></i><i></i><i></i>"; chat.appendChild(ty); chat.scrollTop = 1e6;
      await wait(Math.min(1500, 450 + m.text.length * 5)); ty.remove();
      const p = (m.products || []).filter(Boolean)[0];
      chat.insertAdjacentHTML("beforeend", bubble({ text: m.text, prod: p && p.handle, t: new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }) })); chat.scrollTop = 1e6;
      $("#simQuick").innerHTML = (m.chips || []).map((c) => `<button>${esc(c)}</button>`).join("");
      if (m.cta === "wa") simLog("Ensi transfiere a un asesor humano con el contexto completo", "warn");
    }
    const st = simEngine.state;
    simLog(`Ensi entendió: ${[st.product && "producto ✔", st.city && "ciudad: " + esc(st.city), st.persona && "perfil: " + st.persona, st.objections.length && "objeción: " + st.objections.join(", ")].filter(Boolean).join(" · ") || "conversación abierta"}`);
    T.upsertLead({ stage: "conversando", via: "Click to WhatsApp", city: st.city || undefined, cart: st.product ? [st.product] : undefined, value: st.product ? byH[st.product].price : undefined });
    T.ev("chat_msg", { text: text.slice(0, 100) });
  }
  function bindSimulador() {
    $$("[data-ad]").forEach((b) => b.onclick = () => { adSel = +b.dataset.ad; simEngine = null; render("simulador"); });
    const a = ADS[adSel];
    $("#ctwaBtn").onclick = async () => {
      if (simEngine) return;
      simEngine = window.ENSI_ENGINE({ channel: "whatsapp", ad: a.product, adGreeting: !!a.auto }); // el referral del anuncio trae el producto
      $("#simIn").disabled = false; $("#simForm button").disabled = false; $("#waStatus").textContent = "en línea";
      const ctwa = "ctwa_" + Math.random().toString(36).slice(2, 10);
      localStorage.setItem("ens_source_v1", JSON.stringify({ channel: "Click to WhatsApp", utm_source: "instagram", utm_medium: "paid_social", utm_campaign: "WPP/ENS/EDIT", utm_content: `Anuncio ${a.id}`, fbclid: "", ctwa_clid: ctwa, landing: "whatsapp", at: Date.now() }));
      T.source = JSON.parse(localStorage.getItem("ens_source_v1"));
      T.upsertLead({ stage: "nuevo", via: "Click to WhatsApp", source: T.source, name: "Cliente simulado (tú)", cart: [a.product], value: byH[a.product].price });
      T.ev("ctwa_click", { ad: a.id, ctwa_clid: ctwa });
      simLog(`Clic en <b>Enviar mensaje</b> · se abre WhatsApp con el mensaje del anuncio prellenado · ctwa_clid <code>${ctwa}</code>`, "ad");
      simLog("Lead creado en el CRM con campaña, anuncio y producto de interés");
      if (a.auto) {
        // Meta muestra el saludo automático del anuncio y las preguntas sugeridas; el cliente toca una o escribe
        const chat = $("#simChat"), tm = new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
        chat.insertAdjacentHTML("beforeend", `<div class="wb in"><span class="tpl">Anuncio · saludo automático</span>${md(a.auto)}<time>${tm}</time></div>`);
        $("#simQuick").innerHTML = a.ice.map((c) => `<button>${esc(c)}</button>`).join("");
        simLog("El cliente ve el saludo automático y las preguntas sugeridas del anuncio. Ensi responde según lo que toque, sin repetir el precio.", "ad");
      } else await simBot(a.greet);
      $("#simIn").focus();
    };
    $("#webBtn").onclick = () => {
      const url = `index.html?utm_source=facebook&utm_medium=paid_social&utm_campaign=VENTAS%2FENS%2FCATALOGO&utm_content=${a.id}&fbclid=demo${Date.now().toString(36)}#/p/${a.product}`;
      simLog("Clic en <b>Comprar</b> → abre la ficha del producto con UTM + fbclid. Lo que hagas allá aparece aquí y en el Pipeline.", "ad");
      window.open(url, "_blank");
    };
    $("#simForm").onsubmit = (e) => { e.preventDefault(); const v = $("#simIn").value.trim(); if (!v || !simEngine) return; $("#simIn").value = ""; simBot(v); };
    $("#simQuick").onclick = (e) => { const b = e.target.closest("button"); if (b && simEngine) simBot(b.textContent); };
    // Silencio del cliente: Ensi hace seguimiento a los 10 min, 30 min y 1 h (cada uno aporta algo nuevo);
    // si sigue sin responder, pasa a la secuencia A de recaptación (plantillas, ventana de 24 h).
    $("#simSilence").onclick = async () => {
      if (!simEngine) { toast("Primero toca “Enviar mensaje” en el anuncio"); return; }
      const lv = (simEngine.state.fu || 0) + 1, mins = ["10 min", "30 min", "1 h"][lv - 1];
      if (lv > 3 || simEngine.state.handoff) { T.upsertLead({ stage: "recaptar" }); simLog("Sin respuesta tras 3 seguimientos → entra a la secuencia A de recaptación", "warn"); seqId = "A"; seqStep = -1; setTimeout(() => go("secuencia"), 700); return; }
      const fu = simEngine.followUp(lv); if (!fu) return;
      const chat = $("#simChat");
      chat.insertAdjacentHTML("beforeend", `<div class="wa-sys">⏱ ${mins} sin respuesta del cliente</div>`);
      for (const m of fu) { const p = (m.products || []).filter(Boolean)[0]; chat.insertAdjacentHTML("beforeend", bubble({ text: m.text, prod: p && p.handle, t: `+${mins}` })); $("#simQuick").innerHTML = (m.chips || []).map((c) => `<button>${esc(c)}</button>`).join(""); }
      chat.scrollTop = 1e6;
      simLog(`Seguimiento automático a los ${mins}: ${["un dato nuevo del producto", "prueba social (reseña real de Google)", "fecha límite / oferta de asesor"][lv - 1]}`, "ad");
      $("#simSilence").textContent = lv < 3 ? `⏱ Simular silencio: +${["30 min", "1 h"][lv - 1]}` : "⏱ Sigue sin responder → recaptación";
    };
  }

  /* ---------------- ARQUITECTURA ---------------- */
  function vArquitectura() {
    return `<div class="head fade"><div><h1>Cómo se implementa sobre Shopify</h1><p>Ensifera ya vende en Shopify (ensifera.co) y atiende por Mercately. La propuesta conecta lo que ya existe; no obliga a cambiar de plataforma.</p></div></div>
    <div class="flow fade"><span>📣 Meta Ads</span><i>→</i><span>💬 WhatsApp línea principal</span><i>→</i><span>🐦 Ensi (IA)</span><i>→</i><span>🧑‍💼 Asesor por sede</span><i>→</i><span>💳 Pago</span><i>→</i><span>⭐ Reseña + recompra</span></div>
    <div class="arch fade">
      <div class="node ad"><h4>Pauta (Meta)</h4><ul><li>Click to WhatsApp (campañas WPP/ENS/*)</li><li>Ventas a la web con catálogo (Advantage+)</li><li>Pixel + API de Conversiones (CAPI) desde Shopify</li><li>Audiencias: WA interesados, checkout 7 d, compradores</li></ul></div>
      <div class="node"><h4>Tienda Shopify</h4><ul><li>Tema 2.0 con las secciones de este preview</li><li>Checkout con WhatsApp en el paso 1</li><li>Wompi / Mercado Pago, Addi, contra entrega</li><li>Recomendaciones de combos (app de bundles)</li><li>Reseñas de Google embebidas</li></ul></div>
      <div class="node ai"><h4>Ensi (IA de ventas)</h4><ul><li>Web: widget en el tema (app embed)</li><li>WhatsApp: conectado a la línea vía Mercately/API</li><li>Claude con el catálogo y las políticas como contexto</li><li>Pasa a humano con resumen del caso</li></ul></div>
      <div class="node crm"><h4>CRM</h4><ul><li>Mercately (actual) o Kommo / HubSpot</li><li>Pipeline, asignación por sede, score</li><li>Secuencias A, B, C con plantillas aprobadas</li><li>Webhooks de Shopify: checkout, pago, pedido</li></ul></div>
    </div>
    <div class="grid2">
      <div class="card fade"><h3>Plan de implementación sugerido</h3><table>
        <tr><th>Semana</th><th>Entregable</th></tr>
        <tr><td>1</td><td>Tema Shopify: home, ficha con combos, colecciones, reseñas, imágenes WebP 1:1</td></tr>
        <tr><td>2</td><td>Checkout con captura de WhatsApp, pasarela, contra entrega, Pixel + CAPI</td></tr>
        <tr><td>3</td><td>Ensi en web y WhatsApp con base de conocimiento + entrenamiento con chats reales de los asesores</td></tr>
        <tr><td>4</td><td>CRM: pipeline, asignación por sede, plantillas y secuencias A/B/C; tablero de KPIs</td></tr>
        <tr><td>5+</td><td>Optimización semanal: guiones de objeciones, pruebas A/B de mensajes, reportes de ROAS real</td></tr></table></div>
      <div class="card fade"><h3>KPIs que mediremos desde el día 1</h3><div class="list">
        <div class="li">⏱️<span><b>Tiempo de primera respuesta</b><small>Meta: menos de 1 minuto, 24/7</small></span></div>
        <div class="li">🎯<span><b>Conversación → venta</b><small>Por campaña, anuncio, sede y asesor</small></span></div>
        <div class="li">🛒<span><b>Carritos recuperados</b><small>Valor recuperado por la secuencia B</small></span></div>
        <div class="li">💰<span><b>ROAS real</b><small>Ventas de WhatsApp + web atribuidas a la pauta (hoy los reportes muestran ROAS 0 la mayoría de días)</small></span></div>
        <div class="li">⭐<span><b>Reseñas nuevas en Google / mes</b><small>Secuencia C</small></span></div>
      </div></div>
    </div>`;
  }

  /* ---------------- router ---------------- */
  let current = "resumen";
  const VIEWS = { resumen: [vResumen, animBars], pipeline: [vPipeline], lead: [vLead, () => { $("#leadSel").onchange = (e) => { selected = e.target.value; render("lead"); }; }], secuencia: [vSecuencia, bindSecuencia], simulador: [vSimulador, bindSimulador], arquitectura: [vArquitectura] };
  function animBars() { requestAnimationFrame(() => $$(".fbar i").forEach((i) => (i.style.width = Math.max(1.5, +i.dataset.w) + "%"))); }
  function render(tab) {
    current = tab; const [v, b] = VIEWS[tab];
    $("#main").innerHTML = v(); b && b();
    $$("#tabs button").forEach((x) => x.classList.toggle("on", x.dataset.tab === tab));
  }
  function go(tab) { history.replaceState(null, "", "#" + tab); render(tab); scrollTo(0, 0); }
  $("#tabs").onclick = (e) => { const b = e.target.closest("button"); if (b) go(b.dataset.tab); };
  document.addEventListener("click", (e) => {
    const l = e.target.closest("[data-lead]"); if (l) { selected = l.dataset.lead; go("lead"); return; }
    const g = e.target.closest("[data-go]"); if (g) { if (g.dataset.seq) { seqId = g.dataset.seq; seqStep = -1; } go(g.dataset.go); return; }
    const t = e.target.closest("[data-toast]"); if (t) toast(t.dataset.toast);
  });
  $("#resetCrm").onclick = () => { if (confirm("¿Reiniciar la demo (carrito, chat y lead en vivo)?")) { T.reset(); render(current); toast("Demo reiniciada"); } };
  // actualización en vivo cuando la tienda (otra pestaña) registra eventos
  let syncT; window.addEventListener("ens:sync", () => { clearTimeout(syncT); syncT = setTimeout(() => { if (["resumen", "pipeline", "lead"].includes(current)) { render(current); toast("🔴 Nueva actividad en la tienda"); } }, 400); });
  addEventListener("hashchange", () => { const h = location.hash.slice(1); if (VIEWS[h] && h !== current) render(h); });
  const start = (location.hash || "#resumen").slice(1);
  if (start === "lead") { const lv = liveLead(); if (lv) selected = lv.id; }
  render(VIEWS[start] ? start : "resumen");
})();
