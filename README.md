# Ensifera · Preview de tienda + Ensi + CRM

Prototipo navegable para revisión de Ensifera Editores (JK Marketing Digital, dic-2026).

| Página | Qué muestra |
|---|---|
| `index.html` | Tienda: home interactiva, catálogo real (46 productos, WebP 1:1), fichas con combos, carrito, checkout colombiano de 3 pasos y pasarela **simulada** |
| `crm.html` | CRM: resumen con datos reales de pauta, pipeline (tu sesión aparece en vivo), Lead 360, secuencias de recaptación A/B/C y simulador de anuncio Click to WhatsApp / Click a web |
| `analisis.html` | Autoanálisis crítico: ¿compraría aquí? |
| `docs/` | Implementación en Shopify y prompt de sistema de Ensi |

Sitio 100 % estático (sin dependencias ni build). Para verlo localmente:

```
python -m http.server 5173
```

- Ningún pago es real; la pasarela no pide datos de tarjeta.
- Los leads del CRM son ficticios, salvo tu propia sesión (guardada solo en tu navegador).
- Lo que Ensifera debe confirmar está marcado como CONFIRMAR / PROPUESTA y listado en el botón “Revisión Ensifera”.
