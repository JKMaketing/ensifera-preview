/* QA de diseño responsivo (solo para revisión, no se carga en la tienda).
   Uso en la consola o desde un navegador automatizado: await ENS_AUDIT()
   Recorre las rutas, hace scroll para disparar lazy/reveal y reporta por ruta:
   scroll horizontal, elementos que se salen de la pantalla e imágenes rotas.
   Ignora paneles que están ocultos a propósito fuera de pantalla (carrito, modal, Ensi). */
window.ENS_AUDIT = async (routes) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  routes = routes || ["#/", "#/c/guias", "#/c/mesa", "#/c/optica", "#/c/ninos", "#/p/guia-de-campo-aves-de-colombia", "#/p/libros-las-aves-mas-hermosas-de-colombia", "#/p/binoculares-megrezo-10-42", "#/p/cartilla-colorear-aves-caribe", "#/checkout"];
  if (window.ENS_STORE && !window.ENS_STORE.cart.length) window.ENS_STORE.addToCart("guia-de-campo-aves-de-colombia", 1, { silent: true });
  const res = {};
  for (const r of routes) {
    if (r.startsWith("#")) { location.hash = r; await wait(900); }
    const H = document.documentElement.scrollHeight;
    for (let y = 0; y < H; y += innerHeight * 0.8) { window.scrollTo({ top: y, behavior: "instant" }); await wait(50); }
    window.scrollTo({ top: 0, behavior: "instant" }); await wait(150);
    const W = innerWidth, bad = [];
    const clipped = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { if (p === document.body || p === document.documentElement) break; const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX) || s.position === "fixed") return true; } return false; };
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(".drawer,.modal,#ensi,.ensi")) continue;
      const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden" || s.position === "fixed") continue;
      const b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
      if ((b.right > W + 1 || b.left < -1) && !clipped(el)) bad.push((el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + [...el.classList].slice(0, 2).join(".")) + ` (${Math.round(b.left)}→${Math.round(b.right)})`);
    }
    const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src).map((i) => i.src.split("/").pop());
    res[r] = { hscroll: document.documentElement.scrollWidth > W + 1, fuera: [...new Set(bad)].slice(0, 5), rotas: broken.slice(0, 3) };
  }
  return res;
};
