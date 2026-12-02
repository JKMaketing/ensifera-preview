# Ensi · Universo de objeciones e interrupciones

Plan de conversación para que Ensi atienda **cualquier pregunta lanzada a mitad del chat** sin perder el hilo ni su personalidad (cálida, breve, con emojis puntuales, una sola pregunta por turno).

## 1. Por qué "colapsaba" en la conversación dirigida

Ensi guía la venta con una **pregunta pendiente** (para quién es → qué le gusta → ciudad → cierre). Cuando el cliente escribía algo que no respondía esa pregunta y que el motor no reconocía (p. ej. *"¿Qué otra opción tienes aparte de estos dos libros?"*), el motor caía en un atajo que asumía que el cliente sí había respondido: decía **"¡Perfecto!"** y repetía la pregunta pendiente (*"¿Desde qué ciudad nos escribes?"*). Había un segundo atajo igual cuando ya había recomendación (*"¡Perfecto! 🙌 ¿Te la agrego al carrito?"*).

**Corrección de raíz**
1. El atajo "¡Perfecto! + siguiente pregunta" solo se usa si el mensaje **realmente aportó un dato** (para quién, uso, nivel, edad, ciudad). Si es una pregunta, nunca.
2. Toda interrupción se responde primero en su contenido y luego Ensi **retoma el flujo**: *"… Y retomando: ¿a qué ciudad te lo enviamos?"*. Si la interrupción merece su propia pregunta de validación (p. ej. *"¿Qué te hace dudar?"*), esa reemplaza a la pendiente.
3. Si Ensi no tiene el dato, lo dice con honestidad, lo deja anotado para un asesor y retoma.

## 2. Fuentes

| Fuente | Qué aporta |
|---|---|
| **Meta Business Suite** (≈25 conversaciones reales de Instagram, WhatsApp y Messenger leídas en solo lectura, sep–dic 2026) | Guiones de los asesores, objeciones reales y fricciones (marcadas **MBS** abajo) |
| **Mercately** (reportes diarios de pauta de julio 2026: conversaciones, ventas, costo por conversación) | Línea base: ~1 venta por cada 112 conversaciones; no se pudo exportar el historial de chats |
| **Previstas** | Objeciones típicas de compra de libros/óptica por chat en Colombia, construidas sobre los mismos patrones |

> Para producción conviene exportar 100–200 conversaciones completas de Mercately y ampliar esta matriz con frecuencias reales.

## 3. Matriz por etapa del embudo

Formato: **lo que dice el cliente** → **cómo responde Ensi** (respuesta directa) → **pregunta de validación / retoma**.

### A. Producto y alternativas
| Cliente | Ensi | Sigue con | Fuente |
|---|---|---|---|
| "¿Qué otra opción tienes aparte de estos?" / "¿qué más me recomiendas?" | 2 alternativas del mismo tipo, no mostradas antes y dentro del presupuesto | "¿Buscas algo más económico, de otro tema o para otra persona?" | Captura |
| "¿Diferencia entre X y Y?" | Para qué sirve cada uno, en una línea | "¿Más para campo o para la casa?" | Previsto |
| "¿La de Colombia trae las de los Andes?" | Sí, trae todas las aves del país | "¿Solo Andes o varias regiones?" | **MBS** |
| "¿Qué edición es?" / "¿está actualizada?" | La más reciente, taxonomía eBird/Clements 2022 | Retoma | **MBS** |
| "¿Trae mapas / cantos / cuántas especies?" | El dato exacto de la ficha; si el libro no lo trae, dice cuál sí | Retoma | Previsto |
| "¿Es muy pesada?" | Formato de mano; la regional pesa menos | Retoma | Previsto |
| "¿Hay stock?" | Sí, despacho en 24 h hábiles (CONFIRMAR) | Retoma | Previsto |
| "¿Me la firman?" | Tarjeta con dedicatoria; firma del autor no garantizada | Retoma | Previsto |
| "Ya tengo una guía" | Qué la complementa (regional, Mamíferos, libreta) | Retoma | Previsto |
| "¿En inglés?" / extranjeros | Field Guide en inglés; modo inglés | Ciudad / link | **MBS** |

### B. Precio y pago
| Cliente | Ensi | Sigue con | Fuente |
|---|---|---|---|
| "Está muy caro" | Empatía sin rebajar | "¿Es el presupuesto o si es la indicada?" → cuotas/contra entrega o versión más liviana | **MBS** |
| "Lo vi más barato en otro lado" | Original + obsequio + envío; "cuéntame dónde y lo reviso" | Retoma | Previsto |
| "¿Descuento si llevo 2?" | −10% en el segundo (PROPUESTA) | Retoma | Previsto |
| "Espero al Black Friday / la quincena" | La promo ya está activa; separar hoy, contra entrega o cuotas | Retoma | Previsto |
| "No tengo tarjeta" / "¿aceptan Nequi?" / "¿efectivo?" | El medio exacto que pidió | Retoma | Previsto |
| "¿Pago la mitad?" | Cuotas con Addi | Retoma | Previsto |
| "¿Mando pantallazo?" | No hace falta: el link confirma solo | Retoma | **MBS** (fricción) |
| "Me da miedo pagar en línea" | Contra entrega en ciudades principales | Retoma | Previsto |

### C. Confianza
| Cliente | Ensi | Sigue con | Fuente |
|---|---|---|---|
| "¿Es confiable?" / "¿es una estafa?" | Editorial de la Guía (+35.000), tiendas, 4,9★ | "¿Prefieres pagar al recibir?" | Previsto |
| "¿Es original?" | Sí, directo de la editorial | Retoma | Previsto |
| "¿Garantía?" / "¿y si no le gusta?" | Cambio sin costo si llega con defecto; tarjeta sin precio | Ayudar a elegir | Previsto |
| "Me estafaron" / "no ha llegado" | Disculpa + relevo prioritario a humano (sin vender) | Número de pedido | Previsto |

### D. Envío
| Cliente | Ensi | Sigue con | Fuente |
|---|---|---|---|
| "¿Cuánto demora?" | 1–3 días hábiles principales, 3–6 resto | "¿A qué ciudad?" | **MBS** |
| "¿Llega a mi vereda?" | Sí, todo el país | Nombre del municipio | Previsto |
| "Lo necesito para mañana" | Tiempos reales + recoger en 2 h en Cali/Bogotá | Retoma | Previsto |
| "Envíaselo a mi mamá" | Directo, con tarjeta y sin precio | Retoma | Previsto |
| "El envío es caro" | Gratis a principales; recargo de transportadora; recoger gratis | Retoma | Previsto |
| "¿Tienen tienda física?" | Direcciones y horario | "¿En qué ciudad estás?" | **MBS** |
| "¿Envíos internacionales?" | Solo Colombia; asesor para exterior | "¿Colombia o exterior?" | Previsto |

### E. Decisión
| Cliente | Ensi | Sigue con | Fuente |
|---|---|---|---|
| "Lo voy a pensar" | Respeto + "¿qué te hace dudar?" | Botones de duda | **MBS** |
| "Lo consulto con mi esposa" | Resumen corto para compartir | Retoma | Previsto |
| "Mejor no" / "ya no lo quiero" | Sin presión; pregunta qué lo hizo cambiar | Cierre amable | Previsto |
| "Uso Merlin/eBird" | Se complementan; sin señal la guía no falla | Retoma | Previsto |
| "Me gusta más la de Ayerbe" | Reconoce su valor; pregunta qué le gusta; diferencia de la McMullan | Comparar páginas | **MBS** |

### F. Servicio (fricciones reales)
| Cliente | Ensi | Sigue con | Fuente |
|---|---|---|---|
| "¿Por qué no me respondieron?" | "Tienes toda la razón, lo siento"; aquí responde al instante | Retoma | **MBS** (41 h sin respuesta) |
| "Ya me escribieron lo mismo dos veces" | Disculpa; no repetirá | Retoma | **MBS** (promo duplicada) |
| "Muchas gracias" (tras la ficha) | Calidez + retoma el cierre | Cierre | **MBS** (conversación que se enfría) |
| "¿Atienden domingos?" | Horario de tienda; Ensi responde a cualquier hora | Retoma | Previsto |
| "¿Eres un bot?" | Asistente virtual de Ensifera; ofrece asesor | ¿En qué te ayudo? | Previsto |

## 4. Cómo se prueba

- **Universo de interrupciones**: ~70 preguntas/objeciones de esta matriz, cada una lanzada en un punto al azar de 8 conversaciones dirigidas (web orgánica, ficha, profesor, WhatsApp orgánico, Click to WhatsApp con saludo automático, prellenado, binoculares, niños). Se verifica que responda lo preguntado (palabras esperadas), que no colapse, ≤2 burbujas, una pregunta y que retome o valide.
- **Universo general**: miles de conversaciones al azar por los 6 canales con mensajes de una letra, emojis, ciudades, despedidas, etc.
- Resultado al publicar: 0 fallas en ambos universos (ver commit).
