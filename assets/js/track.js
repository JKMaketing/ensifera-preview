/* ==========================================================================
   Ensifera · Tracking compartido (tienda ↔ bot ↔ CRM)
   En producción: Shopify Customer Events (Web Pixel) + Meta Pixel + Conversions
   API + webhook al CRM (Mercately / HubSpot / Kommo). En el preview todo se
   guarda en localStorage para que el CRM muestre tu propia sesión EN VIVO.
   ========================================================================== */
(function () {
  const KEY_EV = "ens_events_v1", KEY_LEAD = "ens_lead_v1", KEY_SRC = "ens_source_v1";
  const now = () => Date.now();
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  // 1) Atribución de origen: UTM + fbclid (Click a web) o ctwa (Click to WhatsApp)
  function captureSource() {
    const q = new URLSearchParams(location.search || (location.hash.split("?")[1] || ""));
    const has = ["utm_source", "utm_campaign", "fbclid", "ctwa_clid", "ad"].some((k) => q.get(k));
    let src = read(KEY_SRC, null);
    if (has || !src) {
      src = {
        channel: q.get("ctwa_clid") ? "Click to WhatsApp" : q.get("fbclid") || q.get("utm_source") ? "Click a web (Meta)" : "Directo / orgánico",
        utm_source: q.get("utm_source") || (q.get("fbclid") ? "facebook" : "directo"),
        utm_medium: q.get("utm_medium") || (q.get("fbclid") ? "paid_social" : "none"),
        utm_campaign: q.get("utm_campaign") || "",
        utm_content: q.get("utm_content") || q.get("ad") || "",
        fbclid: q.get("fbclid") || "",
        ctwa_clid: q.get("ctwa_clid") || "",
        landing: location.hash || "#/",
        at: now(),
      };
      write(KEY_SRC, src);
    }
    return src;
  }

  const T = {
    source: captureSource(),
    events() { return read(KEY_EV, []); },
    lead() { return read(KEY_LEAD, null); },
    /** Registra un evento con nombre estándar de Meta cuando aplica. */
    ev(type, data = {}) {
      const list = read(KEY_EV, []);
      const e = { t: now(), type, data };
      // de-duplicar vistas repetidas en < 3 s
      const last = list[list.length - 1];
      if (last && last.type === type && JSON.stringify(last.data) === JSON.stringify(data) && e.t - last.t < 3000) return;
      list.push(e);
      write(KEY_EV, list.slice(-400));
      // Espejo de lo que se enviaría a Meta Pixel / CAPI (visible en consola para la demo)
      const metaMap = { view_product: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", add_payment_info: "AddPaymentInfo", purchase: "Purchase", lead: "Lead", chat_start: "Contact" };
      if (metaMap[type] && window.console) console.debug("[Meta CAPI · simulado]", metaMap[type], data);
      window.dispatchEvent(new CustomEvent("ens:track", { detail: e }));
    },
    /** Crea/actualiza el lead (perfil) — se llama al capturar celular o datos. */
    upsertLead(patch) {
      const cur = read(KEY_LEAD, null) || { id: "L-" + Math.random().toString(36).slice(2, 7).toUpperCase(), createdAt: now(), stage: "nuevo", source: T.source };
      if (cur.stage === "venta" && patch.stage && patch.stage !== "venta") patch = Object.assign({}, patch, { stage: "venta" }); // un cliente no "retrocede"
      const next = Object.assign(cur, patch, { updatedAt: now() });
      write(KEY_LEAD, next);
      window.dispatchEvent(new CustomEvent("ens:lead", { detail: next }));
      return next;
    },
    reset() { [KEY_EV, KEY_LEAD, KEY_SRC, "ens_cart_v1", "ens_chat_v1", "ens_orders_v1"].forEach((k) => localStorage.removeItem(k)); },
  };
  // Sincroniza pestañas abiertas (tienda en una, CRM en otra)
  window.addEventListener("storage", (e) => { if (e.key === KEY_EV || e.key === KEY_LEAD) window.dispatchEvent(new CustomEvent("ens:sync")); });
  window.ENS_TRACK = T;
})();
