# Handoff para Victor — página /pages/black-friday, 3 dic 2026

Contexto: la venta de Black Friday terminó el 27 de noviembre. La página
`/pages/black-friday` (template `templates/page.bfcm.json`, sección
`sections/bfcm-landing.liquid`) se quedó mostrando contenido de la venta ya
vencida: fecha "21–27 November 2026", encabezado "On sale now" sobre la
grilla de productos, y dos respuestas del FAQ que afirman que el descuento
sigue activo.

## 0. Recordatorio de la trampa de siempre (no es nueva, pero aplica directo acá)

`templates/page.bfcm.json` vive dividido: el repo trae la estructura de
bloques del product-card pero **`"settings": {}` vacío** — todo el contenido
real (título, `date_line`, fechas del countdown, los seis links de
categoría, las seis preguntas/respuestas del FAQ, `signup_legal`) sólo existe
en el tema vivo, puesto a mano en el Theme Customizer. Si alguna vez subís
ese archivo completo desde el repo, borrás todo ese contenido.

Mi arreglo de hoy (abajo) **no toca ese archivo** — toca `sections/bfcm-landing.liquid`,
que sí está versionado completo en el repo sin ese problema. Lo dejo anotado
igual porque es la misma carpeta y cualquier cosa que se toque ahí después
puede pisar la trampa.

## 1. Ya arreglado directo en Shopify Admin (sin deploy, nada que hacer)

El `description_tag` de la página (metafield `global.description_tag`) tenía
"Seven days of savings at ONA Coffee this Black Friday, 21–27 November
2026...". Lo reescribí vía Admin API a una versión sin fecha, apta para los
once meses hasta la próxima campaña. El `title_tag` no tenía fecha, se dejó
igual.

## 2. Arreglo de código, en PR, pendiente de tu revisión y deploy

[PR #504](https://github.com/ideum-co/ona_theme2026/pull/504) —
`sections/bfcm-landing.liquid`.

La causa real: el countdown (`assets/bfcm-countdown.js`) ya pone
`data-phase="ended"` en el `[data-bfcm-root]` y cambia el status a "That's a
wrap" cuando la venta termina — pero nada escondía la línea de fechas
(`.bfcm-landing__dates`) ni el encabezado de la grilla de productos
(`.bfcm-landing__section-title`, dentro de `.bfcm-landing__products`). Esas
dos quedaban visibles todo el año con el texto de la última campaña.

El PR agrega dos reglas CSS scoped a `[data-phase='ended']` que esconden
ambas. Ojo con el selector del heading: está limitado a
`.bfcm-landing__products .bfcm-landing__section-title` porque esa misma
clase también la usa el heading del FAQ ("Good to know"), que sí debe seguir
visible.

Sin cambios de JS ni de schema. `node --test tests/*.test.mjs` da 512/512 en
local. Esto arregla el problema para todas las campañas futuras, no sólo la
de este año — una vez que esté mergeado y desplegado.

## 3. Pendiente, sólo en el Theme Customizer (no es código, no hay PR posible)

Las respuestas del FAQ son contenido estacional puesto a mano cada campaña,
viven en `templates/page.bfcm.json` en el tema vivo (ver trampa arriba), así
que no hay archivo de repo que tocar. Dos de las seis respuestas quedaron
diciendo cosas falsas ahora mismo:

- **faq_a_1** ("When does the sale run?") dice: *"Our Black Friday sale runs
  from Saturday 21 to Friday 27 November 2026..."* — sale ya pasó.
- **faq_a_3** ("Do discounts stack?") dice: *"Sale pricing applies
  automatically at checkout..."* — el descuento automático venció el 27 nov
  a las 12:59, confirmado en Shopify Admin (discount "Black Friday 2026",
  status EXPIRED). No hay error de precio, pero el texto sigue afirmando que
  sí hay descuento.

Sugerencia de texto de reemplazo (o lo que prefieras, mientras no afirme una
fecha o descuento activo):

- faq_a_1: *"Our Black Friday sale runs for seven days every November —
  sign up above and we'll email you when the next one goes live."*
- faq_a_3: *"When the sale is live, pricing applies automatically at
  checkout and can't be combined with other discount codes."*

Esto se edita directo en el editor de temas, página `/pages/black-friday`,
sección "main" → bloque de FAQ. Es contenido, no deploy — se ve en vivo apenas
se guarda.

Cualquier cosa me escribís.

Felipe Arango
iDeum
