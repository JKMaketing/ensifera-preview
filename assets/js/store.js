/* ==========================================================================
   Ensifera · Tienda preview (vanilla JS, sin dependencias, ~0 KB de framework)
   Rutas:  #/  ·  #/c/:cat  ·  #/p/:handle  ·  #/checkout  ·  #/gracias/:id
   ========================================================================== */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const T = window.ENS_TRACK, B = window.BRAND, P = window.POLICY;
  const C = window.CATALOG, byH = Object.fromEntries(C.map((p) => [p.handle, p]));
  const fmt = (n) => "$" + Math.round(n).toLocaleString("es-CO");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const img = (p, i = 0, small = false) => `assets/img/p/${p.handle}-${Math.min(i, p.images.length - 1)}${small ? "-s" : ""}.webp`;
  const icon = (id, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const CAT = {
    guias: { name: "Guías de campo", desc: "Identifica en campo con las ilustraciones de Miles McMullan: nacionales, regionales y de mamíferos.", tile: "guia-de-campo-aves-de-colombia" },
    mesa: { name: "Libros de mesa", desc: "Gran formato, pasta dura y fotografía de clase mundial. Para regalar, exhibir y atesorar.", tile: "libros-las-aves-mas-hermosas-de-colombia" },
    optica: { name: "Binoculares y óptica", desc: "Vortex, Bushnell y más. Te ayudamos a elegir según tu presupuesto y tu forma de pajarear.", tile: "binoculares-vortex-optics-triumph-hd-10-42" },
    ninos: { name: "Para niños", desc: "Cartillas para colorear por región: 16 especies, QR y aprendizaje sin pantallas.", tile: "cartilla-colorear-mamiferos-colombia" },
    accesorios: { name: "Accesorios", desc: "Todo lo que acompaña una buena salida de campo.", tile: "accesorios-libreta-notas-pajarear-campo" },
    todo: { name: "Todo el catálogo", desc: "Las 46 referencias de Ensifera en un solo lugar.", tile: "guia-ilustrada-de-los-mamiferos-de-colombia" },
  };
  const BEST = ["guia-de-campo-aves-de-colombia", "libros-las-aves-mas-hermosas-de-colombia", "guia-ilustrada-de-los-mamiferos-de-colombia", "libros-mariposas-andinas-de-colombia", "guia-aves-andes-colombianos", "libros-aves-silvestres-de-colombia", "binoculares-megrezo-10-42", "accesorios-libreta-notas-pajarear-campo"];
  const TAGS = { "guia-de-campo-aves-de-colombia": "Más vendido", "libros-las-aves-mas-hermosas-de-colombia": "Ideal para regalo", "guia-ilustrada-de-los-mamiferos-de-colombia": "Primera en Colombia", "libros-mariposas-andinas-de-colombia": "Edición de lujo", "binoculares-megrezo-10-42": "Para empezar", "guia-field-guide-to-the-birds-of-colombia": "In English" };
  const TYPE_LABEL = { guias: "Guía de campo", mesa: "Libro de mesa", optica: "Óptica", ninos: "Cartilla", accesorios: "Accesorio" };

  /* ---------------- product helpers ---------------- */
  const KB = window.KB;
  function hook(p) {
    if (KB[p.handle]) return KB[p.handle].hook;
    const s = p.desc.split(/\n|(?<=\.)\s/)[0];
    return s.length > 120 ? s.slice(0, 117) + "…" : s;
  }
  function bullets(p) {
    if (KB[p.handle]) return KB[p.handle].bullets;
    const d = p.desc.replace(/•\s*\n\s*/g, "• ");
    const b = d.split("\n").filter((l) => l.trim().startsWith("•")).map((l) => l.replace(/^•\s*/, "").replace(/\.$/, "").trim()).filter((l) => l.length > 2 && l.length < 110);
    if (b.length) return b.slice(0, 6);
    return d.split(/(?<=\.)\s+/).filter((s) => s.length > 20 && s.length < 140).slice(0, 4).map((s) => s.replace(/^Caracter[ií]sticas\s*:\s*/i, "").replace(/\.$/, ""));
  }
  /** Fecha estimada de entrega (días hábiles, festivos de dic. incluidos). */
  const HOL = ["2026-12-08", "2026-12-25", "2027-01-01", "2027-01-11"];
  function addBiz(d, n) { const x = new Date(d); while (n > 0) { x.setDate(x.getDate() + 1); const iso = x.toISOString().slice(0, 10); if (x.getDay() % 6 !== 0 && !HOL.includes(iso)) n--; } return x; }
  const dfmt = (d) => d.toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" }).replace(".", "");
  function etaText(main = true) { const t = new Date(); const a = addBiz(t, main ? 1 : 3), b = addBiz(t, main ? 3 : 6); return `Si pides hoy, te llega entre el <b>${dfmt(a)}</b> y el <b>${dfmt(b)}</b>`; }
  function regionOf(p) { return window.REGIONS.find((r) => r.guide === p.handle || r.cartilla.includes(p.handle)); }
  /** Recomendaciones de combo dentro del mismo catálogo. */
  function comboFor(p) {
    if (KB[p.handle]) return KB[p.handle].combo.map((h) => byH[h]).filter(Boolean);
    const reg = regionOf(p);
    let hs = [];
    if (p.cat === "guias" && reg) hs = [...reg.cartilla.slice(0, 1), "accesorios-libreta-notas-pajarear-campo", "guia-de-campo-aves-de-colombia"];
    else if (p.cat === "guias") hs = ["accesorios-libreta-notas-pajarear-campo", "binoculares-megrezo-10-42", "guia-ilustrada-de-los-mamiferos-de-colombia"];
    else if (p.cat === "mesa") hs = ["libros-las-aves-mas-hermosas-de-colombia", "libros-mariposas-andinas-de-colombia", "libros-alas-de-colombia-arte-color-vuelo"];
    else if (p.cat === "optica") hs = ["guia-de-campo-aves-de-colombia", "accesorios-libreta-notas-pajarear-campo", "guia-aves-andes-colombianos"];
    else if (p.cat === "ninos") { const r = window.REGIONS.find((x) => x.cartilla.includes(p.handle)); hs = ["binoculares-aurosports-10x25", ...C.filter((x) => x.cat === "ninos" && x.handle !== p.handle).slice(0, 2).map((x) => x.handle)]; if (r) hs.unshift(r.guide); }
    else hs = ["guia-de-campo-aves-de-colombia", "binoculares-megrezo-10-42"];
    return [...new Set(hs)].filter((h) => h !== p.handle).map((h) => byH[h]).filter(Boolean).slice(0, 3);
  }
  function card(p, o = {}) {
    const tag = o.tag || TAGS[p.handle];
    const alt = p.images.length > 1 ? `<img class="alt" src="${img(p, 1, true)}" alt="" loading="lazy" decoding="async" width="400" height="400">` : "";
    return `<article class="card ${o.cls || ""}" data-h="${p.handle}">
      <div class="media">${tag ? `<span class="tag ${o.leaf ? "leaf" : ""}">${esc(tag)}</span>` : ""}
        <img src="${img(p, 0, true)}" alt="${esc(p.title)}" loading="lazy" decoding="async" width="400" height="400">${alt}</div>
      <div class="body"><span class="type">${TYPE_LABEL[p.cat] || p.type}</span>
        <h3><a href="#/p/${p.handle}">${esc(p.title)}</a></h3>
        ${o.why ? `<p class="why">${esc(o.why)}</p>` : ""}
        <div class="foot"><div><div class="price">${fmt(p.price)}${p.compare ? `<s>${fmt(p.compare)}</s>` : ""}</div><div class="ship-mini">Envío incluido*</div></div>
        <button class="add" data-add="${p.handle}" aria-label="Agregar ${esc(p.title)} al carrito">${icon("plus")}</button></div>
      </div></article>`;
  }

  /* ---------------- cart ---------------- */
  let cart = store.get("ens_cart_v1", []);
  const saveCart = () => { store.set("ens_cart_v1", cart); renderCartBadge(); };
  function addToCart(h, q = 1, opts = {}) {
    const p = byH[h]; if (!p) return;
    const ex = cart.find((l) => l.h === h);
    if (ex) { ex.q += q; if (opts.combo) ex.combo = true; } else cart.push({ h, q, combo: !!opts.combo });
    saveCart();
    T.ev("add_to_cart", { handle: h, title: p.title, value: p.price * q, combo: !!opts.combo });
    if (!opts.silent) toast(`${icon("check")} ${esc(p.title.length > 38 ? p.title.slice(0, 36) + "…" : p.title)} agregado`);
    $$(`[data-add="${h}"]`).forEach((b) => { b.classList.add("done"); b.innerHTML = icon("check"); setTimeout(() => { b.classList.remove("done"); b.innerHTML = icon("plus"); }, 1600); });
    if (opts.open) openCart();
  }
  function totals(city, method) {
    let sub = 0, disc = 0, items = 0;
    cart.forEach((l) => { const p = byH[l.h]; if (!p) return; sub += p.price * l.q; items += l.q; if (l.combo) disc += p.price * l.q * P.comboDiscount; });
    const ship = shippingFor(city, method);
    return { sub, disc: Math.round(disc), ship: ship.cost, shipLabel: ship.label, eta: ship.eta, total: Math.round(sub - disc + (ship.cost || 0)), items };
  }
  function shippingFor(city, method) {
    if (method === "pickup") return { cost: 0, label: "Gratis · recoges en tienda", eta: "Listo en 2 horas" };
    if (!city) return { cost: 0, label: "Incluido a ciudades principales", eta: P.etaMain };
    const main = P.mainCities.some((c) => norm(c) === norm(city) || norm(c).startsWith(norm(city) + ","));
    return main ? { cost: 0, label: "Incluido", eta: P.etaMain } : { cost: P.otherCityFee, label: fmt(P.otherCityFee), eta: P.etaOther };
  }
  function renderCartBadge() {
    const n = cart.reduce((a, l) => a + l.q, 0), b = $("#cartCount");
    b.textContent = n; b.classList.toggle("on", n > 0); b.classList.remove("bump"); void b.offsetWidth; if (n) b.classList.add("bump");
  }
  function renderCart() {
    const body = $("#cartBody"), foot = $("#cartFoot");
    if (!cart.length) {
      body.innerHTML = `<div class="empty"><p style="font-size:2.4rem;margin:0">🪶</p><p><b>Tu carrito está vacío</b></p><p>¿No sabes por dónde empezar? Ensi te recomienda en 30 segundos.</p><button class="btn btn-primary" data-open-bot>Ayúdame a elegir</button></div>`;
      foot.innerHTML = ""; return;
    }
    const t = totals(), goal = 1; // envío ya incluido en ciudades principales
    const upH = ["accesorios-libreta-notas-pajarear-campo", "cartilla-colorear-mamiferos-colombia", "guia-aves-andes-colombianos"].find((h) => !cart.some((l) => l.h === h));
    const up = upH && byH[upH];
    body.innerHTML = `
      <div class="progress">${icon("truck")} <b>¡Tu envío está incluido!</b> a ciudades principales <span class="flag">CONFIRMAR</span><div class="bar"><i style="width:100%"></i></div></div>
      ${cart.map((l) => { const p = byH[l.h]; return `<div class="line-item"><img src="${img(p, 0, true)}" alt="" width="72" height="72">
        <div><h4>${esc(p.title)}</h4><div class="meta">${fmt(p.price)}${l.combo ? ` · <b style="color:var(--pine)">Combo −${P.comboDiscount * 100}%</b>` : ""}</div>
        <div class="qty"><button data-q="${l.h}" data-d="-1" aria-label="Menos">−</button><input value="${l.q}" readonly aria-label="Cantidad"><button data-q="${l.h}" data-d="1" aria-label="Más">+</button></div>
        <button class="rm" data-rm="${l.h}">Quitar</button></div><b>${fmt(p.price * l.q * (l.combo ? 1 - P.comboDiscount : 1))}</b></div>`; }).join("")}
      ${up ? `<div class="upsell"><img src="${img(up, 0, true)}" alt=""><div style="flex:1"><b>Complétalo con ${esc(up.title)}</b><br><span style="color:var(--muted)">${fmt(up.price)} · −${P.comboDiscount * 100}% en combo</span></div><button class="btn btn-sm btn-primary" data-add-combo="${up.handle}">Añadir</button></div>` : ""}`;
    foot.innerHTML = `
      <div class="sum-row"><span>Subtotal (${t.items})</span><span>${fmt(t.sub)}</span></div>
      ${t.disc ? `<div class="sum-row"><span>Ahorro combo</span><span class="disc">−${fmt(t.disc)}</span></div>` : ""}
      <div class="sum-row"><span>Envío</span><span>Incluido*</span></div>
      <div class="sum-row total"><span>Total</span><span>${fmt(t.total)}</span></div>
      <a class="btn btn-primary btn-lg btn-block" href="#/checkout" data-close-all>${icon("lock")} Pagar de forma segura</a>
      <button class="btn btn-ghost btn-block" data-wa-cart style="color:var(--forest)">${icon("wa")} Prefiero terminar por WhatsApp</button>
      <p class="secure" style="margin:0">*Recargo solo para municipios fuera de ciudades principales. Lo ves antes de pagar.</p>`;
  }
  function openCart() { renderCart(); openDrawer("#cart"); T.ev("view_cart", { items: cart.length }); }
  function openDrawer(sel) { $(sel).classList.add("on"); $(sel).setAttribute("aria-hidden", "false"); $("#scrim").classList.add("on"); document.body.style.overflow = "hidden"; }
  function closeDrawers() { $$(".drawer").forEach((d) => { d.classList.remove("on"); d.setAttribute("aria-hidden", "true"); }); $("#scrim").classList.remove("on"); document.body.style.overflow = ""; }

  /* ---------------- toast / modal ---------------- */
  let toastT;
  function toast(html) { const t = $("#toast"); t.innerHTML = html; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); }
  function modal(html) { $("#modalCard").innerHTML = html; $("#modal").classList.add("on"); }
  function closeModal() { $("#modal").classList.remove("on"); }

  /* ---------------- HOME ---------------- */
  function viewHome() {
    const g = byH["guia-de-campo-aves-de-colombia"];
    const words = (s, d0 = 0) => s.split(" ").map((w, i) => `<span class="word" style="animation-delay:${d0 + i * 0.07}s">${w}</span>`).join(" ");
    return `
    <section class="hero" id="hero">
      <div class="hero-media" id="heroMedia"><img src="assets/img/ui/hero-tangara.webp" srcset="assets/img/ui/hero-tangara-s.webp 700w, assets/img/ui/hero-tangara-m.webp 1100w, assets/img/ui/hero-tangara.webp 1800w" sizes="100vw" alt="Tangara turquesa (Tangara mexicana) fotografiada en Colombia" fetchpriority="high" width="1800" height="1380"></div>
      <svg class="hummingbird" viewBox="0 0 64 40" aria-hidden="true"><use href="#i-bird"/></svg>
      <div class="wrap">
        <div>
          <span class="eyebrow on-dark fade-up">Editorial colombiana de naturaleza · desde Cali</span>
          <h1>${words("Colombia tiene más aves que ningún país.", 0.1)} <span class="serif">${words("Llévalas contigo.", 0.55)}</span></h1>
          <p class="fade-up" style="animation-delay:.8s">Guías de campo y libros de naturaleza hechos en Colombia, con las ilustraciones de Miles McMullan y la fotografía de los mejores autores del país.</p>
          <div class="ctas fade-up" style="animation-delay:.95s">
            <a class="btn btn-leaf btn-lg" href="#/" data-scroll="elige">Encuentra tu libro ideal</a>
            <a class="btn btn-ghost btn-lg" href="#/c/guias" style="color:var(--cream)">Ver guías de campo</a>
          </div>
          <div class="hero-proof fade-up" style="animation-delay:1.1s"><span class="stars">★★★★★</span><span><b style="color:#fff">4,9 en Google</b> · +35.000 guías vendidas · Envío incluido a ciudades principales</span></div>
        </div>
        <a class="hero-card fade-up" style="animation-delay:1.25s" href="#/p/${g.handle}">
          <img src="${img(g, 0, true)}" alt="${esc(g.title)}" width="104" height="104">
          <div><span class="k">El más vendido</span><h3>${esc(g.title)}</h3><span class="price">${fmt(g.price)}</span> <span class="ship-mini">· envío incluido</span></div>
        </a>
      </div>
      <div class="scroll-cue" aria-hidden="true"></div>
    </section>

    <section class="trust">
      <div class="wrap">${B.claims.map((c) => `<div class="stat rv"><b data-count="${c.n}" data-dec="${c.decimals || 0}" data-suf="${c.suffix}">0</b><span>${c.label}</span></div>`).join("")}</div>
      <div class="perks">${[["truck", "Envío incluido a ciudades principales"], ["lock", "Pago 100% seguro"], ["shield", "Garantía de calidad y cambios"], ["chat", "Asesoría experta 7 días a la semana"], ["pin", "Tienda física en Cali"]].map(([i, t]) => `<span>${icon(i)} ${t}</span>`).join("")}</div>
    </section>

    <section class="section" id="elige">
      <div class="wrap center">
        <span class="eyebrow rv">Te guiamos en 1 clic</span>
        <h2 class="title rv rv-d1">¿Para quién es el libro?</h2>
        <p class="lead rv rv-d2">Cuéntanos qué buscas y te mostramos lo que recomendaría uno de nuestros asesores.</p>
        <div class="personas" role="tablist">${window.PERSONAS.map((p, i) => `<button class="persona rv rv-d${(i % 4) + 1}" role="tab" data-persona="${p.id}"><span class="pi">${icon(p.icon)}</span><b>${p.label}</b><small>${p.sub}</small></button>`).join("")}</div>
        <div class="picks" id="picks" style="text-align:left"></div>
      </div>
    </section>

    <section class="section" style="padding-top:0">
      <div class="wrap">
        <div class="row-head"><div><span class="eyebrow">Lo que más se llevan</span><h2 class="title">Los favoritos de Ensifera</h2></div><a class="btn btn-ghost" href="#/c/todo" style="color:var(--forest)">Ver todo (46)</a></div>
        <div class="rail" style="margin-top:20px">${BEST.map((h) => card(byH[h], { why: hook(byH[h]) })).join("")}</div>
      </div>
    </section>

    <section class="story" id="story">
      <div class="wrap story-inner">
        <div class="story-sticky"><div class="book-stage" id="bookStage"><img class="book3d" id="book3d" src="assets/img/ui/libro-abierto.webp" alt="Páginas interiores de la Guía de campo de las Aves de Colombia" loading="lazy" width="1100" height="825"><img class="book-front" id="bookFront" src="assets/img/ui/libro-frontal.webp" srcset="assets/img/ui/libro-frontal-s.webp 700w, assets/img/ui/libro-frontal.webp 1100w" sizes="(max-width:860px) 86vw, 560px" alt="" aria-hidden="true" loading="lazy" width="1100" height="998"></div><div class="story-dots" id="storyDots"><i class="on"></i><i></i><i></i></div></div>
        <div class="story-steps">
          <div class="step"><span class="eyebrow on-dark">Por dentro de la guía</span><div class="num">2.100</div><h3>especies de aves, en una sola guía</h3><p>La Guía de campo de las Aves de Colombia reúne en 528 páginas lo que necesitas para reconocer las especies del país, saber dónde están y entender cómo viven.</p></div>
          <div class="step"><div class="num">5.000+</div><h3>ilustraciones a mano de Miles McMullan</h3><p>Machos, hembras, juveniles y aves en vuelo. Siluetas de referencia e índices rápidos por familia para identificar en segundos, aun sin señal.</p></div>
          <div class="step"><div class="num">~2.000</div><h3>mapas de distribución + taxonomía eBird</h3><p>Nombres en español, inglés y científico con taxonomía eBird/Clements (oct. 2022) y códigos QR con recursos digitales. Tu lista de eBird y tu guía, hablando el mismo idioma.</p><p><a class="btn btn-leaf" href="#/p/guia-de-campo-aves-de-colombia">Quiero la guía · ${fmt(byH["guia-de-campo-aves-de-colombia"].price)}</a></p></div>
        </div>
      </div>
    </section>

    <section class="section" id="regiones">
      <div class="wrap">
        <span class="eyebrow rv">Pajarea donde estés</span>
        <h2 class="title rv rv-d1">Una guía para cada región de Colombia</h2>
        <p class="lead rv rv-d2">Elige tu región o tu próximo destino. Te mostramos la guía regional (más liviana para llevar en la mochila) y su combo ideal.</p>
        <div class="locate rv rv-d3">${icon("pin")} <span>¿Dónde vives o a dónde viajas?</span>
          <select id="deptPick" aria-label="Departamento"><option value="">Elige tu departamento…</option></select></div>
        <div class="regions">
          <div class="region-list" id="regionList">${window.REGIONS.map((r, i) => `<button class="region-btn ${i === 0 ? "on" : ""}" data-region="${r.id}"><span><b>${r.name}</b><small>${r.sub}</small></span>${icon("leaf")}</button>`).join("")}</div>
          <div class="region-panel" id="regionPanel"></div>
        </div>
      </div>
    </section>

    <section class="section" style="background:var(--paper-2)">
      <div class="wrap">
        <div class="row-head"><div><span class="eyebrow">Explora por colección</span><h2 class="title">Encuentra tu siguiente aventura</h2></div></div>
        <div class="cols">${["guias", "mesa", "optica", "ninos"].map((k, i) => { const p = byH[CAT[k].tile]; const n = C.filter((x) => x.cat === k).length; return `<a class="col-tile rv rv-d${i + 1}" href="#/c/${k}"><img src="${img(p, 0)}" alt="" loading="lazy" width="800" height="800"><span class="lbl"><span>${CAT[k].name}<small>${n} productos</small></span>→</span></a>`; }).join("")}</div>
      </div>
    </section>

    <section class="section">
      <div class="wrap ugc">
        <div class="phone rv" id="ugcPhone">
          <img class="poster" src="assets/video/guardian-poster.webp" alt="Niño explorador mostrando la Guía de campo de las Aves de Colombia" loading="lazy">
          <button class="unmute" id="unmute" hidden>🔊 Activar sonido</button>
        </div>
        <div>
          <span class="eyebrow rv">Así se vive en campo</span>
          <h2 class="title rv rv-d1">“La biblia de los pájaros”</h2>
          <p class="quote rv rv-d2">Un pequeño guardián de las aves nos muestra cómo usa su guía en el bosque: buscar, comparar, identificar.</p>
          <p class="lead rv rv-d3">Contenido real de nuestra comunidad. Cuando una guía es fácil de usar, hasta los más pequeños se convierten en expertos.</p>
          <div class="rv rv-d4" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px"><a class="btn btn-primary" href="#/p/guia-de-campo-aves-de-colombia">Ver la Guía de campo</a><a class="btn btn-ghost" href="#/c/ninos" style="color:var(--forest)">Cartillas para niños</a></div>
        </div>
      </div>
    </section>

    <section class="section" style="background:var(--paper-2)" id="reviews">
      <div class="wrap">
        <div class="reviews-head">
          <div><span class="eyebrow">Lo que dicen en Google</span><h2 class="title">Personas reales, experiencias reales</h2></div>
          <div class="g-score" style="margin-left:auto"><span class="g-logo"><i style="color:#4285F4">G</i><i style="color:#EA4335">o</i><i style="color:#FBBC05">o</i><i style="color:#4285F4">g</i><i style="color:#34A853">l</i><i style="color:#EA4335">e</i></span><b>4,9</b><div><span class="stars">★★★★★</span><br><small>${B.google.count} opiniones · ${B.google.place}</small></div></div>
        </div>
      </div>
      <div class="rev-track-wrap"><div class="rev-track">${[...window.REVIEWS, ...window.REVIEWS].map((r, i) => `<figure class="review" style="margin:0" ${i >= window.REVIEWS.length ? 'aria-hidden="true"' : ""}><span class="stars">${"★".repeat(r.stars)}</span><p>“${esc(r.text)}”</p><figcaption class="who"><span class="avatar" style="background:${["#2E5236", "#6AAE79", "#8a6d3b", "#3d6b8a"][i % 4]}">${esc(r.name[0])}</span><span><b>${esc(r.name)}</b><small>Reseña de Google · ${esc(r.when)}</small></span></figcaption></figure>`).join("")}</div></div>
    </section>

    <section class="section" id="faq">
      <div class="wrap">
        <div class="center"><span class="eyebrow">Compra con tranquilidad</span><h2 class="title">Preguntas frecuentes</h2></div>
        <div class="faq">${window.FAQ.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</div>
        <div class="cta-band rv" style="margin-top:56px">
          <div><span class="eyebrow on-dark">¿Aún con dudas?</span><h2 class="title" style="color:#fff">Te ayudamos a elegir el indicado, en minutos.</h2><p style="color:#cfd8cf;margin:0">Nuestro asistente Ensi conoce todo el catálogo y, si lo prefieres, te pasa con un asesor por WhatsApp.</p></div>
          <div style="display:grid;gap:10px"><button class="btn btn-light btn-lg" data-open-bot>${icon("chat")} Hablar con Ensi ahora</button><button class="btn btn-wa btn-lg" data-wa-general>${icon("wa")} Escribir por WhatsApp</button></div>
        </div>
      </div>
    </section>`;
  }
  function bindHome() {
    // personas
    $$("[data-persona]").forEach((b) => b.addEventListener("click", () => {
      $$("[data-persona]").forEach((x) => x.classList.toggle("on", x === b));
      const per = window.PERSONAS.find((x) => x.id === b.dataset.persona);
      const why = { campo: ["La referencia #1 para identificar en campo", "Ideal para empezar: 10×42 + soporte para celular", "Para registrar tus avistamientos"], regalo: ["El regalo que se recuerda: ~1.000 fotografías", "La primera guía de mamíferos de Colombia", "País N.º 1 en mariposas, en gran formato"], decorar: ["Gran formato, pasta dura de lujo", "+300 fotografías que lucen en cualquier sala", "30 años de fotografía de campo"], ninos: ["Colorear 16 especies con QR", "Livianos y de bolsillo, ideales para niños", "Su primera bitácora de naturalista"], ciencia: ["553 especies, IUCN y CITES", "Taxonomía eBird/Clements", "Para monitoreo de fauna"] }[per.id];
      $("#picks").innerHTML = `<div class="pick-intro"><span>✨ <b>Nuestra recomendación</b> para “${per.label.toLowerCase()}”</span><button class="link" data-open-bot data-ctx="${per.id}">¿Dudas? Pregúntale a Ensi →</button></div>` + per.picks.map((h, i) => card(byH[h], { why: why[i], tag: i === 0 ? "Recomendado" : "", leaf: true })).join("");
      T.ev("persona_select", { persona: per.id });
      window.ENSI && window.ENSI.setContext({ persona: per.id });
    }));
    // regiones
    const sel = $("#deptPick");
    const fill = () => { if (!window.COLOMBIA) return setTimeout(fill, 200); sel.innerHTML += Object.keys(window.COLOMBIA).map((d) => `<option>${esc(d)}</option>`).join(""); };
    fill();
    sel.addEventListener("change", () => { const r = window.REGIONS.find((x) => x.depts.includes(sel.value)); if (r) showRegion(r.id, true); T.ev("region_select", { dept: sel.value }); });
    $$("[data-region]").forEach((b) => b.addEventListener("click", () => showRegion(b.dataset.region, true)));
    showRegion("andes");
    // video lazy + autoplay muted in view
    const phone = $("#ugcPhone");
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      let v = phone.querySelector("video");
      if (e.isIntersecting) {
        if (!v) {
          v = document.createElement("video"); v.muted = true; v.loop = true; v.playsInline = true; v.preload = "none"; v.setAttribute("aria-label", "Video: guardián de las aves usando la guía");
          v.poster = "assets/video/guardian-poster.webp";
          v.innerHTML = `<source src="assets/video/guardian.webm" type="video/webm"><source src="assets/video/guardian.mp4" type="video/mp4">`;
          phone.querySelector(".poster").replaceWith(v); $("#unmute").hidden = false;
        }
        if (!REDUCED) v.play().catch(() => {});
      } else if (v) v.pause();
    }), { threshold: 0.35 });
    io.observe(phone);
    $("#unmute").addEventListener("click", (e) => { const v = phone.querySelector("video"); if (!v) return; v.muted = !v.muted; v.play(); e.target.textContent = v.muted ? "🔊 Activar sonido" : "🔇 Silenciar"; T.ev("video_unmute", {}); });
    // story steps
    const steps = $$(".step");
    const so = new IntersectionObserver((es) => { es.forEach((e) => e.target.classList.toggle("on", e.isIntersecting)); const i = steps.findIndex((x) => x.classList.contains("on")); if (i >= 0) $$("#storyDots i").forEach((d, k) => d.classList.toggle("on", k === i)); }, { rootMargin: innerWidth < 860 ? "-50% 0px -35% 0px" : "-40% 0px -40% 0px" });
    steps.forEach((s) => so.observe(s));
  }
  function showRegion(id, user) {
    const r = window.REGIONS.find((x) => x.id === id); if (!r) return;
    $$("[data-region]").forEach((b) => b.classList.toggle("on", b.dataset.region === id));
    const g = byH[r.guide], extras = [...r.cartilla.slice(0, 1), "accesorios-libreta-notas-pajarear-campo"].map((h) => byH[h]).filter(Boolean);
    const total = g.price + extras.reduce((a, p) => a + p.price * (1 - P.comboDiscount), 0);
    $("#regionPanel").innerHTML = `<div class="media"><img src="${img(g, 0)}" alt="${esc(g.title)}" width="800" height="800" loading="lazy"></div>
      <div><span class="eyebrow">Guía regional · ${esc(r.name)}</span><h3 style="font-size:1.4rem;margin:.3em 0">${esc(g.title)}</h3><p style="color:var(--ink-2);font-size:.92rem">${esc(hook(g))}</p>
      <div class="combo-mini"><b style="font-size:.85rem">Combo región ${esc(r.name)} <span class="save">−${P.comboDiscount * 100}% en complementos</span> <span class="flag">PROPUESTA</span></b>
      ${[g, ...extras].map((p) => `<div class="combo-line"><img src="${img(p, 0, true)}" alt=""><span>${esc(p.title)}</span><span class="p">${fmt(p.price)}</span></div>`).join("")}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><button class="btn btn-primary" data-add-region="${r.id}">Agregar combo · ${fmt(total)}</button><a class="link" href="#/p/${g.handle}">Ver la guía</a></div></div>`;
    $("[data-add-region]").onclick = () => { addToCart(g.handle, 1, { silent: true }); extras.forEach((p) => addToCart(p.handle, 1, { combo: true, silent: true })); toast(`${icon("check")} Combo ${esc(r.name)} agregado`); openCart(); };
    if (user) T.ev("region_view", { region: r.id });
  }

  /* ---------------- COLLECTION ---------------- */
  function viewCollection(cat, sort = "best") {
    const meta = CAT[cat] || CAT.todo;
    let list = cat === "todo" || !CAT[cat] ? C.slice() : C.filter((p) => p.cat === cat);
    const rank = (p) => { const i = BEST.indexOf(p.handle); return i < 0 ? 99 : i; };
    if (sort === "best") list.sort((a, b) => rank(a) - rank(b));
    if (sort === "asc") list.sort((a, b) => a.price - b.price);
    if (sort === "desc") list.sort((a, b) => b.price - a.price);
    return `<section class="col-hero"><div class="wrap"><div class="crumbs" style="color:#9fb3a5;padding-top:0"><a href="#/">Inicio</a> / ${esc(meta.name)}</div><h1>${esc(meta.name)}</h1><p>${esc(meta.desc)}</p></div></section>
      <div class="wrap"><div class="toolbar"><div class="chips">${["todo", "guias", "mesa", "optica", "ninos", "accesorios"].map((k) => `<a class="chip ${k === cat ? "on" : ""}" href="#/c/${k}" style="text-decoration:none">${CAT[k].name}</a>`).join("")}</div>
      <label style="font-size:.85rem">Ordenar: <select id="sortSel"><option value="best" ${sort === "best" ? "selected" : ""}>Más vendidos</option><option value="asc" ${sort === "asc" ? "selected" : ""}>Precio: menor a mayor</option><option value="desc" ${sort === "desc" ? "selected" : ""}>Precio: mayor a menor</option></select></label></div>
      ${cat === "optica" ? `<div class="pick-intro" style="margin-bottom:18px">🔭 <span><b>¿No sabes cuál binocular elegir?</b> Para empezar: Megrezo 10×42. Mejor relación calidad/precio: Vortex Triumph HD. Para niños: Aurosports 10×25.</span><button class="link" data-open-bot data-ctx="binoculares">Que Ensi me ayude →</button></div>` : ""}
      <div class="grid" style="padding-bottom:70px">${list.map((p) => card(p)).join("")}</div></div>`;
  }

  /* ---------------- PRODUCT ---------------- */
  function viewProduct(h) {
    const p = byH[h]; if (!p) return `<div class="wrap section center"><h2>No encontramos ese producto</h2><a class="btn btn-primary" href="#/c/todo">Ver catálogo</a></div>`;
    const kb = KB[p.handle] || {};
    const combo = comboFor(p);
    const related = C.filter((x) => x.cat === p.cat && x.handle !== p.handle && !combo.includes(x)).slice(0, 4);
    const cuota = Math.ceil(p.price / 3 / 100) * 100;
    const desc = p.desc.replace(/•\s*\n\s*/g, "• ");
    return `<div class="wrap">
      <div class="crumbs"><a href="#/">Inicio</a> / <a href="#/c/${p.cat}">${CAT[p.cat]?.name || "Catálogo"}</a> / ${esc(p.title)}</div>
      <div class="pdp">
        <div class="gallery">
          <div class="thumbs">${p.images.map((_, i) => `<button class="${i === 0 ? "on" : ""}" data-thumb="${i}" aria-label="Imagen ${i + 1}"><img src="${img(p, i, true)}" alt="" width="76" height="76" loading="lazy"></button>`).join("")}</div>
          <div class="main-img" id="mainImg"><img src="${img(p, 0)}" alt="${esc(p.title)}" width="800" height="800"></div>
        </div>
        <div>
          <span class="eyebrow">${esc(TYPE_LABEL[p.cat] || p.type)}${p.vendor && p.vendor !== "Ensifera" ? " · " + esc(p.vendor) : ""}</span>
          <h1>${esc(p.title)}</h1>
          <div class="rating"><span class="stars">★★★★★</span> <a href="#/" data-scroll="reviews">Tienda 4,9 en Google (${B.google.count})</a></div>
          <div class="price-row"><span class="price">${fmt(p.price)}</span>${p.compare ? `<s>${fmt(p.compare)}</s>` : ""}</div>
          <div class="cuotas">o 3 cuotas de <b>${fmt(cuota)}</b> sin interés <span class="flag">CONFIRMAR</span></div>
          ${window.GIFTS[p.handle] ? `<div class="award" style="margin-top:14px;background:#EEF7F0;border-color:#CFE6D5;color:var(--pine)">🎁 <span><b>De obsequio:</b> ${esc(window.GIFTS[p.handle])}</span></div>` : ""}
          <p class="hook">${esc(hook(p))}</p>
          ${kb.award ? `<div class="award">🏆 ${esc(kb.award)}</div>` : ""}
          <ul class="bullets">${bullets(p).map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
          <div class="buy-box" id="buyBox">
            <div class="urgency"><span class="dot"></span> Disponible · ${etaText(true)} <span class="flag">CONFIRMAR</span></div>
            <div class="urgency" style="color:#8a5a00">🎄 Para recibirlo antes de Navidad, pide antes del <b>&nbsp;18 de diciembre</b></div>
            <div class="qty-row"><div class="qty"><button data-pq="-1" aria-label="Menos">−</button><input id="pq" value="1" inputmode="numeric" aria-label="Cantidad"><button data-pq="1" aria-label="Más">+</button></div>
              <button class="btn btn-primary btn-lg" style="flex:1" id="addMain">${icon("cart")} Agregar al carrito</button></div>
            <button class="btn btn-leaf btn-lg btn-block" id="buyNow">Comprar ahora</button>
            <div class="ship-calc">${icon("truck")} Envío a <select id="shipCity" aria-label="Ciudad de envío"><option value="">tu ciudad…</option>${P.mainCities.map((c) => `<option>${c}</option>`).join("")}<option value="__otro">Otro municipio</option></select> <span id="shipOut"><b>Incluido</b> en ciudades principales</span></div>
            <div class="assure"><div>${icon("lock")} Pago seguro</div><div>${icon("shield")} Garantía y cambios</div><div>${icon("chat")} Asesoría experta</div></div>
            <button class="link" data-open-bot data-ctx="product:${p.handle}" style="justify-self:start">${icon("chat")} ¿Es el indicado para ti? Pregúntale a Ensi</button>
          </div>
          <div class="acc">
            <details open><summary>Descripción</summary><div class="txt">${esc(desc)}</div></details>
            <details><summary>Envío y entrega</summary><div class="txt">${esc(P.freeShippingNote)}. Ciudades principales: ${P.etaMain}. Otros municipios: ${P.etaOther} (recargo de ${fmt(P.otherCityFee)}). Recibes número de guía por WhatsApp y correo.</div></details>
            <details><summary>Lo que dicen de Ensifera en Google (4,9★)</summary><div class="txt">${window.REVIEWS.slice(0, 3).map((r) => `★★★★★ “${esc(r.text)}” — ${esc(r.name)}`).join("\n\n")}</div></details>
            <details><summary>Pagos, cambios y garantía</summary><div class="txt">Tarjeta, PSE, Nequi, cuotas y contra entrega en ciudades principales. Si tu producto llega con algún defecto de fabricación o daño de transporte, lo cambiamos sin costo.${/vortex/i.test(p.title) ? " Binoculares Vortex con garantía VIP de por vida del fabricante." : ""}</div></details>
          </div>
        </div>
      </div>
      ${combo.length ? `<section style="padding:30px 0 10px"><span class="eyebrow">Arma tu combo</span><h2 class="title" style="font-size:clamp(1.5rem,2.6vw,2.1rem)">Se lleva mejor con…</h2>
      <div class="combo" id="combo"><div class="combo-items">
        <div class="combo-item"><img src="${img(p, 0, true)}" alt="" loading="lazy"><div class="nm">Este producto</div><div class="pp">${fmt(p.price)}</div></div>
        ${combo.map((c, ci) => `<span class="combo-plus">+</span><div class="combo-item" data-ci="${c.handle}"><label><input type="checkbox" ${ci < 2 ? "checked" : ""} data-cc="${c.handle}" aria-label="Incluir ${esc(c.title)}"></label><a href="#/p/${c.handle}"><img src="${img(c, 0, true)}" alt="${esc(c.title)}" loading="lazy"></a><div class="nm">${esc(c.title)}</div><div class="pp">${fmt(c.price)}</div></div>`).join("")}
      </div><div class="combo-total" id="comboTotal"></div></div></section>` : ""}
      ${related.length ? `<section class="section" style="padding-top:50px"><div class="row-head"><div><span class="eyebrow">También te puede gustar</span><h2 class="title" style="font-size:clamp(1.5rem,2.6vw,2.1rem)">Más de ${esc(CAT[p.cat]?.name || "Ensifera")}</h2></div></div><div class="grid" style="margin-top:18px">${related.map((x) => card(x)).join("")}</div></section>` : ""}
    </div>
    <div class="sticky-buy" id="stickyBuy"><img src="${img(p, 0, true)}" alt=""><div class="nm">${esc(p.title)}<br><b>${fmt(p.price)}</b></div><button class="btn btn-primary" id="stickyAdd">Agregar</button></div>`;
  }
  function bindProduct(h) {
    const p = byH[h]; if (!p) return;
    T.ev("view_product", { handle: h, title: p.title, value: p.price });
    window.ENSI && window.ENSI.setContext({ product: h });
    $$("[data-thumb]").forEach((b) => b.addEventListener("click", () => { $$("[data-thumb]").forEach((x) => x.classList.toggle("on", x === b)); const im = $("#mainImg img"); im.style.opacity = 0; setTimeout(() => { im.src = img(p, +b.dataset.thumb); im.style.opacity = 1; }, 150); }));
    const mi = $("#mainImg");
    mi.addEventListener("click", () => mi.classList.toggle("zoom"));
    mi.addEventListener("mousemove", (e) => { if (!mi.classList.contains("zoom")) return; const r = mi.getBoundingClientRect(); mi.querySelector("img").style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; });
    const q = $("#pq");
    $$("[data-pq]").forEach((b) => b.addEventListener("click", () => { q.value = Math.max(1, Math.min(20, (+q.value || 1) + +b.dataset.pq)); }));
    $("#addMain").addEventListener("click", () => addToCart(h, +q.value || 1, { open: true }));
    $("#stickyAdd").addEventListener("click", () => addToCart(h, 1, { open: true }));
    $("#buyNow").addEventListener("click", () => { addToCart(h, +q.value || 1, { silent: true }); location.hash = "#/checkout"; });
    $("#shipCity").addEventListener("change", (e) => { const v = e.target.value; const s = v === "__otro" ? { label: fmt(P.otherCityFee), eta: P.etaOther } : shippingFor(v); $("#shipOut").innerHTML = v ? `<b>${s.label}</b> · ${etaText(v !== "__otro" && !s.cost)}` : `<b>Incluido</b> en ciudades principales`; });
    // combo
    const ct = $("#comboTotal");
    if (ct) {
      const upd = () => {
        const on = $$("[data-cc]").filter((x) => x.checked).map((x) => byH[x.dataset.cc]);
        $$("[data-ci]").forEach((el) => el.classList.toggle("off", !$(`[data-cc="${el.dataset.ci}"]`).checked));
        const full = p.price + on.reduce((a, x) => a + x.price, 0), save = on.reduce((a, x) => a + x.price * P.comboDiscount, 0);
        ct.innerHTML = `<span style="font-size:.85rem;color:var(--muted)">Precio del combo (${on.length + 1} productos)</span><span class="big">${fmt(full - save)}</span>${save ? `<span><span class="save">Ahorras ${fmt(save)}</span> <span class="flag">PROPUESTA</span></span>` : ""}<button class="btn btn-primary btn-block" id="addCombo">${icon("cart")} Agregar combo</button><small style="color:var(--muted)">−${P.comboDiscount * 100}% en los complementos al comprarlos juntos</small>`;
        $("#addCombo").onclick = () => { addToCart(h, 1, { silent: true }); on.forEach((x) => addToCart(x.handle, 1, { combo: true, silent: true })); T.ev("add_combo", { anchor: h, items: on.map((x) => x.handle) }); toast(`${icon("check")} Combo agregado`); openCart(); };
      };
      $$("[data-cc]").forEach((x) => x.addEventListener("change", upd)); upd();
    }
    // sticky buy on mobile
    const sb = $("#stickyBuy");
    new IntersectionObserver(([e]) => sb.classList.toggle("show", !e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 }).observe($("#buyBox"));
    // nudge proactivo del bot tras 25 s en la ficha
    clearTimeout(window.__nudge);
    window.__nudge = setTimeout(() => { if (location.hash === "#/p/" + h && window.ENSI) window.ENSI.nudge(h); }, 25000);
  }

  /* ---------------- CHECKOUT ---------------- */
  let co = store.get("ens_checkout_v1", { step: 1, c: { optin: true, doctype: "CC" }, s: { method: "home", via: "Calle" }, p: { method: "wompi" } });
  const saveCo = () => store.set("ens_checkout_v1", co);
  function viewCheckout() {
    if (!cart.length) return `<div class="wrap section center"><h2 class="title">Tu carrito está vacío</h2><p class="lead">Agrega un producto para continuar con el pago.</p><a class="btn btn-primary" href="#/c/todo">Ver catálogo</a></div>`;
    return `<div class="wrap"><div class="co">
      <div>
        <div class="co-steps" id="coSteps">${["Contacto", "Entrega", "Pago"].map((s, i) => `<div data-st="${i + 1}"><i></i>${i + 1}. ${s}</div>`).join("")}</div>
        <div id="coStep"></div>
      </div>
      <aside class="co-sum panel collapsed" id="coSum"></aside>
    </div></div>`;
  }
  function field(id, label, o = {}) {
    const v = o.val ?? "";
    const req = o.req !== false ? "<em>*</em>" : "";
    const inp = o.type === "select" ? `<select id="${id}" name="${id}" ${o.attrs || ""}>${o.options}</select>` : o.type === "textarea" ? `<textarea id="${id}" name="${id}" rows="2" placeholder="${o.ph || ""}" ${o.attrs || ""}>${esc(v)}</textarea>` : `<input id="${id}" name="${id}" type="${o.type || "text"}" value="${esc(v)}" placeholder="${o.ph || ""}" ${o.attrs || ""}>`;
    const body = o.prefix ? `<div class="prefix"><span>${o.prefix}</span>${inp}</div>` : inp;
    return `<div class="f ${o.span || ""}"><label for="${id}">${label} ${req}</label>${body}<span class="msg">${o.msg || "Este dato es obligatorio"}</span>${o.after || ""}</div>`;
  }
  function renderStep() {
    $$("#coSteps [data-st]").forEach((d) => { const n = +d.dataset.st; d.className = n === co.step ? "on" : n < co.step ? "done" : ""; });
    const box = $("#coStep");
    if (co.step === 1) {
      box.innerHTML = `<div class="panel"><h2>¿A quién le confirmamos el pedido?</h2><p class="hint">Te enviamos la confirmación y la guía de envío por WhatsApp y correo.</p>
      <div class="fg">
        ${field("phone", "Celular (WhatsApp)", { span: "s3", type: "tel", prefix: "+57", val: co.c.phone, ph: "300 123 4567", attrs: 'inputmode="numeric" autocomplete="tel-national" maxlength="12"', msg: "Celular colombiano de 10 dígitos (empieza por 3)" })}
        ${field("email", "Correo electrónico", { span: "s3", type: "email", val: co.c.email, ph: "tu@correo.com", attrs: 'autocomplete="email"', msg: "Revisa el correo (ej. nombre@gmail.com)" })}
        ${field("fname", "Nombres", { span: "s3", val: co.c.fname, attrs: 'autocomplete="given-name"' })}
        ${field("lname", "Apellidos", { span: "s3", val: co.c.lname, attrs: 'autocomplete="family-name"' })}
        ${field("doctype", "Tipo de documento", { span: "s2", type: "select", options: ["CC|Cédula de ciudadanía", "CE|Cédula de extranjería", "NIT|NIT", "PP|Pasaporte", "TI|Tarjeta de identidad"].map((o) => { const [v, l] = o.split("|"); return `<option value="${v}" ${co.c.doctype === v ? "selected" : ""}>${l}</option>`; }).join("") })}
        ${field("docnum", "Número de documento <small style=\"font-weight:500;color:var(--muted)\">(lo pide la transportadora)</small>", { span: "s4", val: co.c.docnum, attrs: 'inputmode="numeric" maxlength="12"', msg: "Entre 5 y 12 dígitos, sin puntos" })}
      </div>
      <label class="toggle-row"><input type="checkbox" id="optin" ${co.c.optin ? "checked" : ""}> Quiero recibir el estado de mi pedido y novedades por WhatsApp</label>
      <div class="co-nav"><a class="link" href="#/" data-open-cart>← Volver al carrito</a><button class="btn btn-primary btn-lg" id="next1">Continuar a entrega →</button></div></div>`;
      const ph = $("#phone");
      ph.addEventListener("input", () => { ph.value = ph.value.replace(/\D/g, "").slice(0, 10).replace(/(\d{3})(\d{0,3})(\d{0,4})/, (m, a, b, c) => [a, b, c].filter(Boolean).join(" ")); });
      ph.addEventListener("blur", () => { const d = ph.value.replace(/\D/g, ""); if (/^3\d{9}$/.test(d)) { T.upsertLead({ phone: "+57" + d, stage: "checkout", cart: cart.map((l) => l.h), value: totals().total }); T.ev("lead", { step: "checkout_phone" }); } });
      $("#next1").addEventListener("click", () => {
        const ok = validate([["phone", (v) => /^3\d{9}$/.test(v.replace(/\D/g, ""))], ["email", (v) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)], ["fname", (v) => v.trim().length > 1], ["lname", (v) => v.trim().length > 1], ["docnum", (v) => /^\d{5,12}$/.test(v.replace(/\D/g, ""))]]);
        if (!ok) return;
        Object.assign(co.c, { phone: ph.value, email: $("#email").value.trim(), fname: $("#fname").value.trim(), lname: $("#lname").value.trim(), doctype: $("#doctype").value, docnum: $("#docnum").value.replace(/\D/g, ""), optin: $("#optin").checked });
        T.upsertLead({ name: co.c.fname + " " + co.c.lname, email: co.c.email, phone: "+57" + co.c.phone.replace(/\D/g, ""), stage: "checkout" });
        co.step = 2; saveCo(); renderStep(); scrollTo({ top: 0, behavior: "smooth" });
      });
    }
    if (co.step === 2) {
      const s = co.s;
      box.innerHTML = `<div class="panel"><h2>¿Dónde lo recibes?</h2><p class="hint">Escribe tu ciudad o municipio y lo encontramos entre los 1.100 de Colombia.</p>
        <div class="opt-cards" style="margin-bottom:18px">
          <label class="opt ${s.method === "home" ? "on" : ""}"><input type="radio" name="smeth" value="home" ${s.method === "home" ? "checked" : ""}><span class="oi">${icon("truck")}</span><span class="ot"><b>Envío a domicilio</b><small>Incluido en ciudades principales</small></span></label>
          <label class="opt ${s.method === "pickup" ? "on" : ""}"><input type="radio" name="smeth" value="pickup" ${s.method === "pickup" ? "checked" : ""}><span class="oi">${icon("pin")}</span><span class="ot"><b>Recoger en tienda</b><small>Cali (San Antonio) o Bogotá (Hacienda Santa Bárbara) · listo en 2 h</small></span><span class="right">Gratis</span></label>
        </div>
        <div id="homeFields" ${s.method === "pickup" ? "hidden" : ""}><div class="fg">
          ${field("citySearch", "Ciudad o municipio", { span: "", val: s.city ? `${s.city}, ${s.dept}` : "", ph: "Ej: Palmira, Envigado, Leticia…", attrs: 'autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="cityList"', msg: "Elige tu municipio de la lista", after: '<div class="search-results" id="cityList" style="grid-template-columns:1fr;position:absolute;top:100%;left:0;right:0;z-index:5;margin-top:4px"></div>' })}
          ${field("dept", "Departamento", { span: "s3", type: "select", options: `<option value="">Selecciona…</option>` + Object.keys(window.COLOMBIA || {}).map((d) => `<option ${s.dept === d ? "selected" : ""}>${esc(d)}</option>`).join("") })}
          ${field("city", "Municipio", { span: "s3", type: "select", options: s.dept ? (window.COLOMBIA[s.dept] || []).map((c) => `<option ${s.city === c ? "selected" : ""}>${esc(c)}</option>`).join("") : `<option value="">Primero el departamento</option>` })}
          <div class="f"><label>Dirección <em>*</em></label><div class="addr">
            <select id="via" aria-label="Tipo de vía">${["Calle", "Carrera", "Avenida", "Avenida Calle", "Avenida Carrera", "Diagonal", "Transversal", "Circular", "Kilómetro", "Vereda", "Manzana"].map((v) => `<option ${s.via === v ? "selected" : ""}>${v}</option>`).join("")}</select>
            <input id="n1" placeholder="5B" value="${esc(s.n1 || "")}" aria-label="Número de vía"><b>#</b><input id="n2" placeholder="38" value="${esc(s.n2 || "")}" aria-label="Número"><b>–</b><input id="n3" placeholder="25" value="${esc(s.n3 || "")}" aria-label="Placa"></div><span class="msg">Completa la dirección (ej. Calle 5B # 38 – 25)</span></div>
          ${field("comp", "Apto, casa, torre, oficina", { span: "s3", req: false, val: s.comp, ph: "Apto 301, Torre 2" })}
          ${field("barrio", "Barrio o conjunto", { span: "s3", val: s.barrio, ph: "San Fernando" })}
          ${field("notes", "Indicaciones para el mensajero", { req: false, type: "textarea", val: s.notes, ph: "Portería, horario de recepción, punto de referencia…" })}
          <div class="addr-preview" id="addrPrev"></div>
        </div></div>
        ${cart.some((l) => window.GIFTS[l.h]) ? `<div class="fg" style="margin:6px 0 4px">${field("giftCart", "🎁 Elige tu cartilla de obsequio", { type: "select", options: (cart.some((l) => l.h === "guia-ilustrada-de-los-mamiferos-de-colombia") && !cart.some((l) => /aves-de-colombia|field-guide/.test(l.h)) ? ["Mamíferos de Colombia"] : window.GIFT_CARTILLAS).map((c) => `<option ${s.giftCart === c ? "selected" : ""}>${c}</option>`).join("") })}</div>` : ""}
        <label class="toggle-row"><input type="checkbox" id="gift" ${s.gift ? "checked" : ""}> ${icon("gift")} Es un regalo: empaque especial, tarjeta y sin precio en el paquete <span class="flag">CONFIRMAR</span></label>
        <div class="reveal-box fg ${s.gift ? "on" : ""}" id="giftBox">${field("giftTo", "¿Para quién es?", { span: "s3", req: false, val: s.giftTo, ph: "Nombre de quien recibe" })}${field("giftMsg", "Mensaje en la tarjeta", { span: "s3", req: false, val: s.giftMsg, ph: "¡Feliz cumpleaños, pajarero!" })}</div>
        <label class="toggle-row"><input type="checkbox" id="inv" ${s.inv ? "checked" : ""}> Necesito factura electrónica a nombre de empresa (NIT)</label>
        <div class="reveal-box fg ${s.inv ? "on" : ""}" id="invBox">${field("invName", "Razón social", { span: "s3", val: s.invName })}${field("invNit", "NIT (con dígito de verificación)", { span: "s3", val: s.invNit, ph: "900123456-7" })}${field("invMail", "Correo de facturación", { val: s.invMail, type: "email" })}</div>
        <div class="co-nav"><button class="link" id="back2">← Contacto</button><button class="btn btn-primary btn-lg" id="next2">Continuar al pago →</button></div></div>`;
      bindAddress();
    }
    if (co.step === 3) {
      const t = totals(co.s.city, co.s.method);
      box.innerHTML = `<div class="panel"><h2>¿Cómo quieres pagar?</h2><p class="hint">${icon("lock")} Pago procesado por pasarela certificada PCI-DSS. Ensifera nunca ve los datos de tu tarjeta.</p>
        <div class="opt-cards">${P.pay.map((m) => `<label class="opt ${co.p.method === m.id ? "on" : ""}"><input type="radio" name="pmeth" value="${m.id}" ${co.p.method === m.id ? "checked" : ""}><span class="oi">${icon(m.icon)}</span><span class="ot"><b>${m.label}${m.confirm ? ' <span class="flag">CONFIRMAR</span>' : ""}</b><small>${m.sub}</small></span></label>`).join("")}</div>
        <div class="panel" style="background:var(--paper);box-shadow:none;margin-top:18px;padding:16px">
          <div class="sum-row"><span>Entrega</span><span>${co.s.method === "pickup" ? "Recoges en tienda · Cali o Bogotá" : esc(addrLine())}</span></div>
          <div class="sum-row" style="margin-top:6px"><span>Llega</span><span>${co.s.method === "pickup" ? t.eta : etaText(!t.ship).replace("Si pides hoy, te llega ", "")}</span></div>
          <div class="sum-row" style="margin-top:6px"><span>A nombre de</span><span>${esc(co.c.fname + " " + co.c.lname)} · ${esc(co.c.phone)}</span></div>
        </div>
        <label class="toggle-row"><input type="checkbox" id="terms"> Acepto los términos, la política de datos personales (Ley 1581 de 2012) y la política de cambios.</label>
        <div class="co-nav"><button class="link" id="back3">← Entrega</button><button class="btn btn-primary btn-lg" id="payBtn">${icon("lock")} Pagar ${fmt(t.total)}</button></div></div>`;
      $$("[name=pmeth]").forEach((r) => r.addEventListener("change", () => { co.p.method = r.value; saveCo(); $$(".opt").forEach((o) => o.classList.toggle("on", o.querySelector("input").checked)); T.ev("add_payment_info", { method: r.value }); }));
      $("#back3").onclick = () => { co.step = 2; saveCo(); renderStep(); };
      $("#payBtn").onclick = () => { if (!$("#terms").checked) { $("#terms").closest(".toggle-row").style.color = "var(--red)"; toast("Acepta los términos para continuar"); return; } gateway(); };
    }
    renderSummary();
  }
  function addrLine() {
    const s = co.s;
    if (s.method === "pickup") return "Recoger en tienda · Cali (Cra 5 # 3-76) o Bogotá (CC Hacienda Santa Bárbara, local A137)";
    const base = `${s.via || "Calle"} ${s.n1 || "…"} # ${s.n2 || "…"} – ${s.n3 || "…"}`;
    return [base, s.comp, s.barrio && "Barrio " + s.barrio, s.city, s.dept].filter(Boolean).join(", ");
  }
  function bindAddress() {
    const s = co.s;
    const prev = () => { const sh = shippingFor(s.city, s.method); $("#addrPrev").innerHTML = `${icon("pin")}<span>Así lo verá el mensajero:<br><b>${esc(addrLine())}</b><br><span style="color:var(--muted)">Envío: ${sh.label} · llega en ${sh.eta}</span></span>`; renderSummary(); };
    $$("[name=smeth]").forEach((r) => r.addEventListener("change", () => { s.method = r.value; $("#homeFields").hidden = s.method === "pickup"; $$(".opt").forEach((o) => o.classList.toggle("on", o.querySelector("input").checked)); saveCo(); prev(); }));
    const dept = $("#dept"), city = $("#city"), cs = $("#citySearch"), list = $("#cityList");
    const fillCities = () => { city.innerHTML = (window.COLOMBIA[dept.value] || []).map((c) => `<option ${s.city === c ? "selected" : ""}>${esc(c)}</option>`).join("") || `<option value="">Primero el departamento</option>`; };
    dept.addEventListener("change", () => { s.dept = dept.value; s.city = (window.COLOMBIA[dept.value] || [])[0] || ""; fillCities(); cs.value = s.city ? `${s.city}, ${s.dept}` : ""; saveCo(); prev(); });
    city.addEventListener("change", () => { s.city = city.value; cs.value = `${s.city}, ${s.dept}`; saveCo(); prev(); });
    const ALL = Object.entries(window.COLOMBIA || {}).flatMap(([d, cs]) => cs.map((c) => ({ c, d, n: norm(c + " " + d) })));
    let active = -1;
    const pick = (o) => { s.city = o.c; s.dept = o.d; dept.value = o.d; fillCities(); city.value = o.c; cs.value = `${o.c}, ${o.d}`; list.innerHTML = ""; cs.closest(".f").classList.remove("err"); cs.closest(".f").classList.add("ok"); saveCo(); prev(); T.ev("location_set", { city: o.c, dept: o.d }); };
    cs.addEventListener("input", () => {
      const q = norm(cs.value).trim(); active = -1;
      if (q.length < 2) { list.innerHTML = ""; return; }
      const res = ALL.filter((o) => o.n.includes(q)).sort((a, b) => (norm(a.c).startsWith(q) ? 0 : 1) - (norm(b.c).startsWith(q) ? 0 : 1)).slice(0, 7);
      list.innerHTML = res.map((o, i) => `<button type="button" class="sr-item" data-i="${i}" style="border:1px solid var(--line);text-align:left;width:100%">${icon("pin")}<span><b>${esc(o.c)}</b><small>${esc(o.d)}${P.mainCities.includes(o.c) ? " · envío incluido" : ""}</small></span></button>`).join("") || `<div class="sr-item">No lo encontramos. Elige departamento y municipio abajo.</div>`;
      $$("[data-i]", list).forEach((b) => b.addEventListener("mousedown", (e) => { e.preventDefault(); pick(res[+b.dataset.i]); }));
      list._res = res;
    });
    cs.addEventListener("keydown", (e) => {
      const items = $$("[data-i]", list); if (!items.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); active = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; items.forEach((x, i) => x.style.background = i === active ? "var(--paper-2)" : "#fff"); }
      if (e.key === "Enter") { e.preventDefault(); pick(list._res[Math.max(0, active)]); }
    });
    cs.addEventListener("blur", () => setTimeout(() => (list.innerHTML = ""), 150));
    ["via", "n1", "n2", "n3", "comp", "barrio", "notes"].forEach((id) => $("#" + id).addEventListener("input", (e) => { s[id] = e.target.value; saveCo(); prev(); }));
    $("#via").addEventListener("change", (e) => { s.via = e.target.value; saveCo(); prev(); });
    const tog = (cb, box, key) => $(cb).addEventListener("change", (e) => { s[key] = e.target.checked; $(box).classList.toggle("on", s[key]); saveCo(); });
    tog("#gift", "#giftBox", "gift"); tog("#inv", "#invBox", "inv");
    $("#giftCart") && (s.giftCart = s.giftCart || $("#giftCart").value, $("#giftCart").addEventListener("change", (e) => { s.giftCart = e.target.value; saveCo(); }));
    ["giftTo", "giftMsg", "invName", "invNit", "invMail"].forEach((id) => $("#" + id).addEventListener("input", (e) => { s[id] = e.target.value; saveCo(); }));
    $("#back2").onclick = () => { co.step = 1; saveCo(); renderStep(); };
    $("#next2").onclick = () => {
      let ok = true;
      if (s.method === "home") {
        ok = validate([["dept", (v) => !!v], ["city", (v) => !!v], ["barrio", (v) => v.trim().length > 1]]);
        const addrOk = [s.n1, s.n2, s.n3].every((x) => (x || "").trim());
        const af = $(".addr").closest(".f"); af.classList.toggle("err", !addrOk); ok = ok && addrOk;
        if (!s.city) { cs.closest(".f").classList.add("err"); ok = false; }
      }
      if (s.inv) ok = validate([["invName", (v) => v.trim().length > 2], ["invNit", (v) => /^\d{6,10}-?\d?$/.test(v.replace(/[.\s]/g, ""))], ["invMail", (v) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)]]) && ok;
      if (!ok) { const f = $(".f.err"); f && f.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
      T.upsertLead({ city: s.method === "pickup" ? "Cali (tienda)" : s.city, dept: s.dept, stage: "checkout" });
      T.ev("shipping_set", { method: s.method, city: s.city, dept: s.dept });
      co.step = 3; saveCo(); renderStep(); scrollTo({ top: 0, behavior: "smooth" });
    };
    prev();
  }
  function validate(rules) {
    let ok = true;
    rules.forEach(([id, fn]) => { const el = $("#" + id); if (!el) return; const good = fn(el.value || ""); el.closest(".f").classList.toggle("err", !good); el.closest(".f").classList.toggle("ok", good); if (!good) ok = false; });
    if (!ok) { const f = $(".f.err input, .f.err select"); f && f.focus(); }
    return ok;
  }
  function renderSummary() {
    const box = $("#coSum"); if (!box) return;
    const t = totals(co.s.city, co.s.method);
    box.innerHTML = `<button class="co-sum-toggle" id="sumTog"><span>${icon("cart")} Ver resumen (${t.items})</span><b>${fmt(t.total)}</b></button>
      <div class="co-sum-body"><h3 style="margin-bottom:14px">Resumen del pedido</h3>
      ${cart.map((l) => { const p = byH[l.h]; return `<div class="line"><span class="q"><img src="${img(p, 0, true)}" alt="" width="56" height="56"><i>${l.q}</i></span><span>${esc(p.title)}${l.combo ? '<br><small style="color:var(--pine)">Combo −10%</small>' : ""}</span><b>${fmt(p.price * l.q * (l.combo ? 1 - P.comboDiscount : 1))}</b></div>`; }).join("")}
      <div style="display:grid;gap:8px;border-top:1px solid var(--line);padding-top:12px;margin-top:6px">
      <div class="sum-row"><span>Subtotal</span><span>${fmt(t.sub)}</span></div>
      ${t.disc ? `<div class="sum-row"><span>Ahorro combo</span><span class="disc">−${fmt(t.disc)}</span></div>` : ""}
      <div class="sum-row"><span>Envío</span><span>${t.ship ? fmt(t.ship) : co.s.city || co.s.method === "pickup" ? "Gratis" : "Incluido*"}</span></div>
      <div class="sum-row total"><span>Total</span><span>${fmt(t.total)}</span></div></div>
      <div class="secure">${icon("lock")} Pago seguro · ${icon("shield")} Garantía Ensifera</div>
      <div class="review" style="width:auto;margin-top:14px;box-shadow:none;background:var(--paper)"><span class="stars">★★★★★</span><p style="font-size:.82rem">“${esc(window.REVIEWS[1].text)}”</p><small style="color:var(--muted)">${esc(window.REVIEWS[1].name)} · Google</small></div></div>`;
    $("#sumTog").onclick = () => box.classList.toggle("collapsed");
  }
  /* Pasarela simulada: no pide datos de tarjeta reales. */
  function gateway() {
    const t = totals(co.s.city, co.s.method), m = P.pay.find((x) => x.id === co.p.method);
    T.ev("payment_attempt", { method: m.id, value: t.total });
    const body = {
      wompi: `<div class="gw-note">En producción aquí se abre el widget seguro de la pasarela (Wompi / Mercado Pago) para escribir la tarjeta. <b>Este preview no recibe datos de tarjeta.</b></div>`,
      pse: `<label class="f"><span style="font-size:.8rem;font-weight:700">Tu banco</span><select>${["Bancolombia", "Banco de Bogotá", "Davivienda", "BBVA", "Banco de Occidente", "Nu", "Nequi"].map((b) => `<option>${b}</option>`).join("")}</select></label><div class="gw-note">Serías redirigido al portal de tu banco (simulado).</div>`,
      nequi: `<div class="gw-note">Te llegaría una notificación push a la app Nequi del ${esc(co.c.phone)} para aprobar el pago (simulado).</div>`,
      addi: `<div class="gw-note">Addi validaría tu cupo en segundos y dividiría el pago en cuotas (simulado).</div>`,
      transfer: `<div class="gw-note">Se muestran los datos de la cuenta empresarial y una Llave Bre-B. <b>Mejora propuesta:</b> en vez de mandar pantallazo, el pago se concilia automáticamente y el pedido pasa a “Pago realizado” en el CRM.</div>`,
      cod: `<div class="gw-note">Pagas en efectivo al recibir. Te confirmaremos por WhatsApp antes de despachar.</div>`,
    }[m.id];
    modal(`<div class="gw-h"><span>${icon("lock")} Pasarela segura · <b>DEMO</b></span><button class="icon-btn" style="color:#fff;width:34px;height:34px" data-close-modal aria-label="Cerrar">${icon("x")}</button></div>
      <div class="gw-b"><div style="text-align:center;font-size:.85rem;color:var(--muted)">Ensifera Editores · ${esc(m.label)}</div><div class="gw-amount">${fmt(t.total)}</div>${body}
      <button class="btn btn-primary btn-lg btn-block" id="gwOk">${m.id === "cod" ? "Confirmar pedido contra entrega" : "Aprobar pago de prueba"}</button>
      ${m.id === "cod" ? "" : `<button class="btn btn-ghost btn-block" id="gwFail" style="color:var(--red)">Simular pago rechazado</button>`}</div>`);
    $("#gwOk").onclick = () => { $(".gw-b").innerHTML = `<div class="spinner"></div><p class="center" style="margin:0">Procesando pago…</p>`; setTimeout(() => placeOrder(m), 1400); };
    const f = $("#gwFail");
    if (f) f.onclick = () => { $(".gw-b").innerHTML = `<div class="spinner"></div><p class="center" style="margin:0">Procesando pago…</p>`; setTimeout(() => failed(m), 1200); };
  }
  function failed(m) {
    T.ev("payment_failed", { method: m.id });
    T.upsertLead({ stage: "pago_fallido" });
    $(".gw-b").innerHTML = `<div style="text-align:center;font-size:2.4rem">😕</div><h3 class="center">Tu banco no aprobó el pago</h3><p class="gw-note" style="text-align:left">No te preocupes, pasa seguido. <b>Tu carrito y tus datos quedaron guardados.</b> Puedes intentarlo de otra forma:</p>
      <button class="btn btn-primary btn-block" id="tryOther">Probar otro medio de pago</button>
      <button class="btn btn-leaf btn-block" id="tryCod">Pagar contra entrega</button>
      <button class="btn btn-wa btn-block" id="tryWa">${icon("wa")} Que un asesor me ayude por WhatsApp</button>`;
    $("#tryOther").onclick = closeModal;
    $("#tryCod").onclick = () => { co.p.method = "cod"; saveCo(); closeModal(); renderStep(); toast("Elegiste pago contra entrega"); };
    $("#tryWa").onclick = () => { closeModal(); waHandoff("Hola, intenté pagar mi pedido en la web y el pago no pasó. ¿Me ayudan a terminar la compra?"); };
  }
  function placeOrder(m) {
    const t = totals(co.s.city, co.s.method);
    const id = "ENS-" + (1000 + Math.floor(Math.random() * 9000));
    const order = { id, at: Date.now(), items: cart.slice(), totals: t, contact: { ...co.c }, ship: { ...co.s }, pay: m.id };
    const orders = store.get("ens_orders_v1", []); orders.push(order); store.set("ens_orders_v1", orders);
    T.ev("purchase", { id, value: t.total, method: m.id, items: cart.map((l) => l.h) });
    T.upsertLead({ stage: "venta", value: t.total, order: id });
    cart = []; saveCart(); co.step = 1; saveCo();
    closeModal(); location.hash = "#/gracias/" + id;
  }
  function viewThanks(id) {
    const o = store.get("ens_orders_v1", []).find((x) => x.id === id);
    if (!o) return `<div class="wrap section center"><h2>Pedido no encontrado</h2><a class="btn btn-primary" href="#/">Ir al inicio</a></div>`;
    const first = byH[o.items[0].h], comp = comboFor(first).filter((p) => !o.items.some((l) => l.h === p.handle)).slice(0, 3);
    const addr = o.ship.method === "pickup" ? "Recoges en Ensifera Nature, Cali" : `${o.ship.via} ${o.ship.n1} # ${o.ship.n2} – ${o.ship.n3}, ${o.ship.city}`;
    return `<div class="wrap ty">
      <div class="ty-hero"><div class="check"><svg viewBox="0 0 24 24" fill="none" stroke="#1A311F" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></div>
      <span class="eyebrow">Pedido ${esc(o.id)} confirmado</span><h1 class="title">¡Gracias, ${esc(o.contact.fname)}! Tus aves van en camino.</h1>
      <p class="lead" style="margin-inline:auto">Te enviamos la confirmación a <b>${esc(o.contact.email)}</b> y por WhatsApp al <b>${esc(o.contact.phone)}</b>.</p></div>
      <div class="timeline">${["Pedido recibido", "Preparando", "Despachado", "Entregado"].map((s, i) => `<div class="${i === 0 ? "on" : ""}"><i></i>${s}</div>`).join("")}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px" class="ty-grid">
        <div class="panel"><h3>Resumen</h3>${o.items.map((l) => `<div class="sum-row" style="margin-top:8px"><span>${l.q}× ${esc(byH[l.h].title)}</span></div>`).join("")}
          <div class="sum-row total" style="margin-top:10px"><span>Total pagado</span><span>${fmt(o.totals.total)}</span></div>
          ${o.ship.giftCart ? `<p style="font-size:.86rem;color:var(--pine);margin:8px 0 0">🎁 Obsequio incluido: forro, postal y cartilla ${esc(o.ship.giftCart)}</p>` : ""}<p style="font-size:.86rem;color:var(--ink-2)">${icon("pin")} ${esc(addr)}<br>${icon("truck")} Llega en ${esc(o.totals.eta)}</p></div>
        <div><p style="font-size:.8rem;font-weight:700;color:var(--muted);margin:0 0 8px">ASÍ TE LLEGA LA CONFIRMACIÓN AL WHATSAPP</p>
          <div class="wa-preview"><div class="bubble in">¡Hola ${esc(o.contact.fname)}! 🐦 Soy Ensi de Ensifera.
Recibimos tu pedido <b>${esc(o.id)}</b> por <b>${fmt(o.totals.total)}</b>.
Te avisaremos por aquí cuando salga con su número de guía. ¿Alguna duda? Responde este mensaje 💚</div>
          <div class="bubble out">¡Gracias! 🙌</div></div></div>
      </div>
      ${comp.length ? `<section style="margin-top:40px"><span class="eyebrow">Completa tu colección</span><h2 class="title" style="font-size:1.6rem">Quienes compraron esto también se llevaron</h2><div class="grid" style="grid-template-columns:repeat(3,1fr);margin-top:16px">${comp.map((p) => card(p)).join("")}</div></section>` : ""}
      <p class="center" style="margin-top:30px"><a class="btn btn-ghost" href="crm.html#lead" style="color:var(--forest)">Ver cómo quedó registrado este cliente en el CRM →</a></p>
    </div>`;
  }

  /* ---------------- WhatsApp handoff (en producción abre wa.me) ---------------- */
  function waHandoff(text) {
    const lead = T.lead();
    const ctx = cart.length ? `\n\nMi carrito: ${cart.map((l) => `${l.q}× ${byH[l.h].title}`).join(", ")}` : "";
    const msg = text + ctx + `\n(ref ${lead ? lead.id : "web"})`;
    T.ev("wa_click", { text: text.slice(0, 80) });
    modal(`<div class="exit-card"><div style="font-size:2.2rem;color:#1FAF57">${icon("wa", "icon")}</div><h3>Te pasamos con un asesor por WhatsApp</h3>
      <p style="font-size:.9rem;color:var(--ink-2);margin:0">En producción esto abre WhatsApp a la línea principal <b>${B.whatsappLabel}</b> <span class="flag">CONFIRMAR</span> con este mensaje ya escrito (y tu contexto para que no repitas nada):</p>
      <div class="wa-preview" style="text-align:left"><div class="bubble out">${esc(msg)}</div></div>
      <a class="btn btn-wa btn-block" href="https://wa.me/${B.whatsapp}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${icon("wa")} Abrir WhatsApp</a>
      <button class="btn btn-ghost btn-block" data-close-modal style="color:var(--forest)">Seguir en la web</button></div>`);
  }

  /* ---------------- exit intent (una vez por sesión) ---------------- */
  function exitIntent() {
    if (sessionStorage.getItem("ens_exit")) return;
    const lead = T.lead();
    if (!cart.length || (lead && lead.phone) || /checkout|gracias/.test(location.hash)) return;
    sessionStorage.setItem("ens_exit", 1);
    const p = byH[cart[0].h];
    T.ev("exit_intent", {});
    modal(`<div class="exit-card"><img src="${img(p, 0, true)}" alt=""><h3>¿Te guardamos tu carrito?</h3><p style="margin:0;color:var(--ink-2);font-size:.92rem">Déjanos tu WhatsApp y te lo enviamos para que termines cuando quieras. Sin spam, solo tu pedido.</p>
      <div class="f"><div class="prefix"><span>+57</span><input id="exitPhone" type="tel" inputmode="numeric" placeholder="300 123 4567" maxlength="12"></div><span class="msg">Celular de 10 dígitos</span></div>
      <button class="btn btn-primary btn-block" id="exitSave">Enviármelo por WhatsApp</button><button class="link" data-close-modal>No gracias, sigo mirando</button></div>`);
    $("#exitSave").onclick = () => { const d = $("#exitPhone").value.replace(/\D/g, ""); if (!/^3\d{9}$/.test(d)) { $("#exitPhone").closest(".f").classList.add("err"); return; } T.upsertLead({ phone: "+57" + d, stage: "carrito_guardado", cart: cart.map((l) => l.h), value: totals().total }); T.ev("lead", { step: "exit_intent" }); closeModal(); toast(`${icon("check")} ¡Listo! Te lo enviamos por WhatsApp`); };
  }

  /* ---------------- search ---------------- */
  function bindSearch() {
    const inp = $("#searchInput"), out = $("#searchResults");
    $("#searchBtn").onclick = () => { $("#searchBar").classList.toggle("open"); if ($("#searchBar").classList.contains("open")) setTimeout(() => inp.focus(), 200); };
    inp.addEventListener("input", () => {
      const q = norm(inp.value).trim(); if (q.length < 2) { out.innerHTML = ""; return; }
      const terms = q.split(/\s+/);
      const scored = C.map((p) => { const hay = norm(p.title + " " + p.type + " " + (KB[p.handle]?.alias || []).join(" ") + " " + (regionOf(p)?.name || "") + " " + p.desc.slice(0, 400)); const s = terms.reduce((a, t) => a + (norm(p.title).includes(t) ? 3 : hay.includes(t) ? 1 : 0), 0); return { p, s }; }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 8);
      out.innerHTML = scored.map(({ p }) => `<a class="sr-item" href="#/p/${p.handle}"><img src="${img(p, 0, true)}" alt=""><span><b>${esc(p.title)}</b><small>${fmt(p.price)}</small></span></a>`).join("") || `<div class="sr-item">Sin resultados. <button class="link" data-open-bot>Pregúntale a Ensi</button></div>`;
      T.ev("search", { q: inp.value });
    });
  }

  /* ---------------- review mode (para que Ensifera corrija) ---------------- */
  const REVIEW_ITEMS = [
    ["wa", "Número de WhatsApp de la línea principal", "Hoy es un marcador (+57 300 000 0000)."],
    ["ship", "Política de envío", "“Envío incluido a ciudades principales” sale de las fichas reales. ¿Qué ciudades cuentan como principales y cuánto cuesta el resto (propuesta: $14.900)?"],
    ["eta", "Tiempos de entrega", "Propuesta: 1–3 días hábiles ciudades principales, 3–6 resto. Despacho en 24 h hábiles."],
    ["combo", "Descuento por combo", "Propuesta: −10% en los complementos al comprar juntos. ¿Lo aprueban o prefieren otro incentivo (regalo, libreta gratis)?"],
    ["pay", "Medios de pago", "¿Qué pasarela usan hoy en Shopify (Wompi, Mercado Pago, ePayco)? ¿Activamos Addi (cuotas) y contra entrega?"],
    ["gift", "Empaque de regalo", "¿Ofrecemos empaque + tarjeta sin costo? Clave en temporada de Navidad."],
    ["pickup", "Recoger en tienda", "¿Activamos recogida en Ensifera Nature (Cali)? ¿Otras sedes: Palmira, Bogotá, Medellín?"],
    ["promo", "Precio de promoción y obsequios", "Tomados de la bandeja real: Guía de campo a $199.800 (antes $219.800) con forro, postal y cartilla regional. ¿Sigue vigente? Hoy ensifera.co muestra $219.800."],
    ["stock", "Inventario y precios", "Precios y disponibilidad tomados de ensifera.co hoy. ¿Algún producto agotado o por descontinuar?"],
    ["reviews", "Reseñas de Google", "Usamos las de Ensifera Nature (4,9★). ¿Hay perfil de Google de la editorial con reseñas de libros?"],
    ["bot", "Tono y respuestas del asistente Ensi", "Revisen 5 conversaciones con el bot: ¿hablan como sus mejores asesores? Marquen frases a cambiar."],
    ["stories", "Historias que cuenta Ensi", "Ensi cuenta casos cortos (“un cliente le regaló la guía a su papá…”) para generar empatía. Hoy son ilustrativos: cámbienlos por anécdotas reales del equipo o de clientes."],
    ["upsell", "Complementos que sugiere Ensi", "Ej.: principiante → binoculares Megrezo; viaje → guía regional; libro de mesa → Mariposas Andinas. ¿Están de acuerdo con las parejas y los porqués?"],
    ["copy", "Textos de la página", "Titulares, beneficios y preguntas frecuentes."],
    ["crm", "Secuencia de seguimiento del CRM", "Tiempos y mensajes de recaptación por WhatsApp (ver crm.html)."],
  ];
  function bindReview() {
    const st = store.get("ens_review_v1", {});
    const body = $("#revBody");
    const render = () => {
      body.innerHTML = `<p style="margin:0;font-size:.88rem;color:var(--ink-2)">Esta tienda es un <b>preview</b>. Los puntos marcados con <span class="flag">CONFIRMAR</span> o <span class="flag">PROPUESTA</span> necesitan validación de Ensifera. Marca lo aprobado y escribe tus correcciones.</p>
      <label class="toggle-row" style="font-size:.84rem"><input type="checkbox" id="hideFlags" ${document.body.classList.contains("hide-flags") ? "checked" : ""}> Ocultar etiquetas en la página (vista cliente final)</label>` +
        REVIEW_ITEMS.map(([id, t, d]) => `<div class="rev-item"><label><input type="checkbox" data-rv="${id}" ${st[id]?.ok ? "checked" : ""}> ${t}</label><small>${d}</small><textarea data-rt="${id}" placeholder="Corrección o comentario…">${esc(st[id]?.note || "")}</textarea></div>`).join("") +
        `<div class="rev-item"><label>Comentario general</label><textarea data-rt="general" placeholder="Lo que quieras cambiar de la página…">${esc(st.general?.note || "")}</textarea></div>
         <button class="link" id="resetDemo">Reiniciar demo (borra carrito, chat y CRM local)</button>`;
      $$("[data-rv]", body).forEach((c) => c.addEventListener("change", () => { st[c.dataset.rv] = { ...(st[c.dataset.rv] || {}), ok: c.checked }; store.set("ens_review_v1", st); count(); }));
      $$("[data-rt]", body).forEach((c) => c.addEventListener("input", () => { st[c.dataset.rt] = { ...(st[c.dataset.rt] || {}), note: c.value }; store.set("ens_review_v1", st); }));
      $("#hideFlags").onchange = (e) => document.body.classList.toggle("hide-flags", e.target.checked);
      $("#resetDemo").onclick = () => { if (confirm("¿Reiniciar la demo en este navegador?")) { T.reset(); location.hash = "#/"; location.reload(); } };
    };
    const count = () => { $("#revCount").textContent = REVIEW_ITEMS.filter(([id]) => !st[id]?.ok).length; };
    const text = () => "CORRECCIONES PREVIEW TIENDA ENSIFERA\n\n" + REVIEW_ITEMS.map(([id, t]) => `${st[id]?.ok ? "✅" : "⬜"} ${t}${st[id]?.note ? "\n   → " + st[id].note : ""}`).join("\n") + (st.general?.note ? `\n\nGeneral: ${st.general.note}` : "");
    $("#revFab").onclick = () => { render(); openDrawer("#revPanel"); };
    $("#revCopy").onclick = () => { navigator.clipboard.writeText(text()).then(() => toast(`${icon("check")} Correcciones copiadas`)); };
    $("#revWa").onclick = () => window.open("https://wa.me/?text=" + encodeURIComponent(text()), "_blank", "noopener");
    count();
  }

  /* ---------------- scroll effects ---------------- */
  let revealIO;
  function initReveal() {
    revealIO && revealIO.disconnect();
    revealIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    $$(".rv").forEach((el) => revealIO.observe(el));
    const cio = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; cio.unobserve(e.target);
      const el = e.target, n = +el.dataset.count, dec = +el.dataset.dec, suf = el.dataset.suf || "", t0 = performance.now(), dur = REDUCED ? 1 : 1500;
      const step = (t) => { const k = Math.min(1, (t - t0) / dur), v = n * (1 - Math.pow(1 - k, 3)); el.textContent = (dec ? v.toFixed(dec).replace(".", ",") : Math.round(v).toLocaleString("es-CO")) + suf; if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }), { threshold: 0.5 });
    $$("[data-count]").forEach((el) => cio.observe(el));
  }
  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY;
      $("#hdr").classList.toggle("scrolled", y > 10);
      const hm = $("#heroMedia"); if (hm && y < innerHeight * 1.2 && !REDUCED) hm.style.transform = `translate3d(0,${y * 0.22}px,0) scale(${1 + y * 0.0002})`;
      const st = $("#story"), bk = $("#bookStage");
      if (st && bk) {
        const r = st.getBoundingClientRect(); const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
        // --p: giro del libro en ángulo · --q: transición al libro abierto y frontal (completa al 85% de la sección y se mantiene)
        const q = Math.min(1, Math.max(0, (p - 0.5) / 0.35));
        bk.style.setProperty("--p", p.toFixed(3)); bk.style.setProperty("--q", q.toFixed(3));
      }
      ticking = false;
    });
  }

  /* ---------------- router ---------------- */
  function route() {
    const h = location.hash.replace(/^#/, "") || "/";
    const [path] = h.split("?");
    const parts = path.split("/").filter(Boolean);
    const app = $("#app");
    let html, after;
    if (!parts.length) { html = viewHome(); after = bindHome; document.title = "Ensifera Editores · Guías de campo y libros de naturaleza (Preview)"; T.ev("page_view", { page: "home" }); }
    else if (parts[0] === "c") { const sort = new URLSearchParams(h.split("?")[1] || "").get("s") || "best"; html = viewCollection(parts[1] || "todo", sort); after = () => { $("#sortSel").onchange = (e) => (location.hash = `#/c/${parts[1] || "todo"}?s=${e.target.value}`); }; document.title = (CAT[parts[1]]?.name || "Catálogo") + " · Ensifera"; T.ev("page_view", { page: "collection", cat: parts[1] }); }
    else if (parts[0] === "p") { html = viewProduct(parts[1]); after = () => bindProduct(parts[1]); document.title = (byH[parts[1]]?.title || "Producto") + " · Ensifera"; }
    else if (parts[0] === "checkout") { html = viewCheckout(); after = () => { if (cart.length) { T.ev("begin_checkout", { value: totals().total, items: cart.length }); const go = () => (window.COLOMBIA ? renderStep() : setTimeout(go, 100)); go(); } }; document.title = "Pago seguro · Ensifera"; }
    else if (parts[0] === "gracias") { html = viewThanks(parts[1]); after = () => {}; document.title = "¡Gracias por tu compra! · Ensifera"; }
    else { html = viewHome(); after = bindHome; }
    document.body.classList.toggle("is-pdp", parts[0] === "p");
    app.innerHTML = html; app.classList.remove("entering"); if (window.__routed) { void app.offsetWidth; app.classList.add("entering"); } window.__routed = true;
    after && after();
    // en la ficha (móvil), el botón de Ensi se aparta mientras los botones de compra están a la vista
    if (window.__buyObs) window.__buyObs.disconnect(); document.body.classList.remove("buybox-in");
    if ($("#buyBox")) { window.__buyObs = new IntersectionObserver(([e]) => document.body.classList.toggle("buybox-in", e.isIntersecting), { rootMargin: "0px 0px -40px 0px" }); window.__buyObs.observe($("#buyBox")); }
    initReveal();
    const scrollTarget = sessionStorage.getItem("ens_scroll_to");
    if (scrollTarget && $("#" + scrollTarget)) { sessionStorage.removeItem("ens_scroll_to"); setTimeout(() => $("#" + scrollTarget).scrollIntoView({ behavior: "smooth" }), 80); }
    else scrollTo(0, 0);
    $$(".nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + path));
    $("#nav").classList.remove("open");
    onScroll();
  }

  /* ---------------- global events ---------------- */
  function init() {
    const ann = [["gift", "🎄 Pide antes del 18 de diciembre y llega antes de Navidad"], ["truck", "Envío incluido a ciudades principales"], ["star", "4,9★ en Google"], ["lock", "Pago 100% seguro"], ["chat", "Asesoría experta por WhatsApp"], ["gift", "Empaque de regalo para Navidad"], ["leaf", "Hecho en Colombia, para Colombia"]];
    const a = ann.map(([i, t]) => `<span>${icon(i)} ${t}</span>`).join("");
    $("#announceTrack").innerHTML = a + a;
    $("#ftrHours").textContent = B.hours;
    renderCartBadge(); bindSearch(); bindReview();
    $("#cartBtn").onclick = openCart;
    $("#burger").onclick = () => $("#nav").classList.toggle("open");
    $("#scrim").onclick = closeDrawers;
    $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeDrawers(); closeModal(); } });
    document.addEventListener("click", (e) => {
      const t = e.target.closest("[data-add],[data-add-combo],[data-close],[data-close-all],[data-q],[data-rm],[data-open-bot],[data-wa-cart],[data-wa-general],[data-scroll],[data-close-modal],[data-open-cart]");
      if (!t) return;
      if (t.dataset.add) { e.preventDefault(); addToCart(t.dataset.add); }
      else if (t.dataset.addCombo) { addToCart(t.dataset.addCombo, 1, { combo: true }); renderCart(); }
      else if (t.hasAttribute("data-close") || t.hasAttribute("data-close-all")) closeDrawers();
      else if (t.dataset.q) { const l = cart.find((x) => x.h === t.dataset.q); l.q = Math.max(0, l.q + +t.dataset.d); if (!l.q) cart = cart.filter((x) => x !== l); saveCart(); renderCart(); }
      else if (t.dataset.rm) { cart = cart.filter((x) => x.h !== t.dataset.rm); saveCart(); renderCart(); T.ev("remove_from_cart", { handle: t.dataset.rm }); }
      else if (t.hasAttribute("data-open-bot")) { e.preventDefault(); closeDrawers(); window.ENSI && window.ENSI.open(t.dataset.ctx); }
      else if (t.hasAttribute("data-wa-cart")) waHandoff("Hola Ensifera, quiero terminar esta compra por WhatsApp.");
      else if (t.hasAttribute("data-wa-general")) waHandoff("Hola Ensifera, quiero asesoría para elegir un libro.");
      else if (t.hasAttribute("data-close-modal")) closeModal();
      else if (t.hasAttribute("data-open-cart")) { e.preventDefault(); openCart(); }
      else if (t.dataset.scroll) { e.preventDefault(); const id = t.dataset.scroll; if ($("#" + id)) $("#" + id).scrollIntoView({ behavior: "smooth" }); else { sessionStorage.setItem("ens_scroll_to", id); location.hash = "#/"; } }
    });
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("hashchange", route);
    document.addEventListener("mouseout", (e) => { if (!e.relatedTarget && e.clientY < 8) exitIntent(); });
    route();
  }

  window.ENS_STORE = { addToCart, openCart, byH, img, fmt, card, comboFor, hook, bullets, totals, waHandoff, toast, get cart() { return cart; }, regionOf };
  init();
})();
