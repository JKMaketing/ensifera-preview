# Ensifera · De este preview a Shopify

ensifera.co ya corre en Shopify (verificado: `/products.json` responde con los 46 productos). Este preview usa exactamente ese catálogo, así que pasar a producción es **tema + apps + automatizaciones**, sin migrar plataforma.

## 1. Tema (Online Store 2.0)

| Bloque del preview | Implementación en Shopify |
|---|---|
| Hero con parallax y colibrí | Sección `hero-ensifera.liquid` (imagen con `image_url` + `srcset` WebP automático de Shopify CDN) |
| Barra de confianza con contadores | Sección con bloques `stat` (número, sufijo, texto) editables desde el personalizador |
| Selector “¿Para quién es?” | Sección con bloques `persona` → cada uno apunta a una colección o a 3 productos (metaobject `persona`) |
| Guía por región + combo región | Metaobject `region` (nombre, departamentos, guía, cartillas) + selector de departamento |
| “Por dentro de la guía” (scroll) | Sección con imagen sticky + bloques de texto; animación CSS `--p` controlada por un JS de 1 KB |
| Video UGC | Bloque de video de Shopify (`video_tag`) con `preload="none"` y reproducción al entrar en pantalla |
| Reseñas de Google | App de reseñas de Google (p. ej. Elfsight o Trustindex) o sección propia con reseñas en metaobjects |
| Ficha: combo “Se lleva mejor con…” | **Shopify Search & Discovery** → “Productos complementarios” + app de bundles (Shopify Bundles o Rebuy) para el −10 % |
| Ficha: fecha estimada de entrega | Snippet Liquid + JS con días hábiles y festivos de Colombia |
| Carrito lateral con upsell | Cart drawer del tema + bloque de recomendación (`recommendations` API) |
| Imágenes 1:1 WebP | Subir las imágenes cuadradas (carpeta `assets/img/p` de este preview); Shopify sirve WebP/AVIF automáticamente |

## 2. Checkout

- **Teléfono obligatorio** y como primer campo: Configuración → Pagos/Checkout → “Información de contacto: teléfono”.
- **Departamento y municipio**: Shopify Colombia ya trae departamentos; para los 1.104 municipios con búsqueda, usar una app de direcciones de Colombia (p. ej. “Colombia Address”/“Dirección Colombia”) o Checkout UI Extension (Shopify Plus).
- **Cédula / NIT**: campo adicional del checkout (app de campos personalizados) — lo exige la transportadora y la factura electrónica.
- **Pagos**: Wompi o Mercado Pago (tarjeta, PSE, Nequi), Addi (cuotas), y contra entrega con app de COD + confirmación por WhatsApp.
- **Regalo**: atributo de carrito “Es un regalo” + mensaje (nota del pedido).

## 3. Medición

- App oficial **Facebook & Instagram** de Shopify → Pixel + **API de Conversiones** (nivel “Máximo”).
- UTM en todos los anuncios: `utm_source=facebook&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}`.
- Click to WhatsApp: el CRM guarda `ctwa_clid` del webhook de WhatsApp para atribuir la venta al anuncio.

## 4. Ensi (asistente de ventas)

- **Web**: app embed del tema que carga el widget (`bot.js` + `bot.css` de este preview).
- **Cerebro**: endpoint propio (Cloudflare Worker / Vercel) que llama a la API de Claude con `docs/ENSI_SYSTEM_PROMPT.md` + catálogo (`products.json`) + políticas. En el widget basta con definir `window.ENSI_LLM_ENDPOINT`; si el endpoint falla, responde el motor determinístico.
- **WhatsApp**: el mismo endpoint conectado a la línea principal vía Mercately (API/webhooks) o WhatsApp Cloud API.
- **Relevo humano**: cuando Ensi detecta queja, compra por cantidad o petición explícita, asigna al asesor de la sede según la ciudad con un resumen.

## 5. CRM y secuencias

- Mercately (actual) o Kommo/HubSpot: pipeline con las etapas del preview, asignación por sede y score.
- Webhooks de Shopify → CRM: `checkouts/create`, `checkouts/update`, `orders/paid`, `orders/fulfilled`.
- Plantillas de WhatsApp a aprobar en Meta (nombres usados en el preview): `seguimiento_interes_v1`, `objecion_precio_v1`, `contenido_valor_v1`, `navidad_fecha_limite`, `reactivacion_v1`, `carrito_pendiente_v2`, `carrito_garantia_v1`, `pedido_confirmado`, `pedido_despachado`, `resena_google`, `crosssell_regional`, `referidos`.

## 6. Pendientes de Ensifera (también en el panel “Revisión Ensifera”)

Número de WhatsApp · ciudades con envío incluido y recargo del resto · tiempos de entrega · pasarela actual · cuotas y contra entrega · descuento de combo · empaque de regalo · recogida en tienda · inventario · acceso a conversaciones reales (Mercately/MBS) para entrenar a Ensi.
