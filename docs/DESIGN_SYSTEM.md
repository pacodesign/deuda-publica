# Design System · Deuda Pública (prototipo SAFIN)

> Documento vivo. **Se actualiza cada vez que se agrega o modifica un componente, token o regla visual.**
> Base: [Material Design 3](https://m3.material.io) · Implementación: React + TypeScript + CSS Modules + CSS custom properties.
> **Origen:** design system del proyecto SMA Residuos (`src/design-system`), copiado sin cambios de arquitectura y adaptado
> a Deuda Pública con semillas de la paleta federal. Las diferencias con SMA están en **§0** y **§13**.

## 0. Adaptación a Deuda Pública

| Tema | SMA Residuos | Deuda Pública |
|---|---|---|
| Semillas de color | guinda · morado `#422B7C` · arena `#BBAE8F` | guinda `#9F2241` · **verde federal `#235B4E`** (secondary) · **dorado `#BC955C`** (tertiary) |
| Logotipo | `BrandLogo` (logo SMA) | **Sin logotipos** (pendiente de autorización): monograma neutro con icono `account_balance`. `BrandLogo` no se copió |
| Estilos de página | CSS Modules | CSS Modules en el DS + **Tailwind solo para layout**; los colores de Tailwind son roles M3 (`tailwind.config.js`), sin hex |
| Componentes nuevos | — | **SegmentedButton** (roadmap M3 de SMA), en `src/design-system/components/SegmentedButton` |
| Documentos | Impresión informativa | **Papel** (`.ds-papel`, `src/theme/TemaPapel.tsx`): vista previa de PDF, impresión y exportaciones PNG/SVG/Excel siempre en tema claro |
| Gráficas | — | Paleta `--chart-1…6` validada en claro y oscuro (§13.2) |
| React | 19 | 19 (se actualizó desde 18 porque el DS usa `ref` como prop) |
| Router | react-router 8 | react-router-dom 6 (HashRouter) vía `LinkProvider` |



---

## 1. Principios

1. **Neutro primero.** La interfaz es mayoritariamente superficies neutras (blancos, grises, negros ligeramente teñidos). El color institucional aparece para **jerarquía y acción**, no para decorar.
2. **El color es una variable.** Ningún componente, página ni estilo usa un hex directo. Todo consume **roles** (`var(--md-sys-color-*)`). Cambiar un seed en `brand.config.ts` repinta todo el sitio, en claro y oscuro.
3. **Material 3 como base, no como límite.** Seguimos tokens, anatomía y estados de M3. Cuando nos desviamos, queda documentado aquí (ver §9).
4. **Accesible por defecto.** Contraste AA mínimo, foco visible, objetivos táctiles ≥ 40px, semántica HTML nativa, `prefers-reduced-motion` respetado.
5. **Contenido contenerizado tipo bento.** El contenido se organiza en bloques (tiles) con bordes redondeados sobre un lienzo neutro, con separación uniforme. Se contenerizan **solo las regiones que lo necesitan** (ver §4).
6. **Las pantallas se construyen solo con el UI Kit.** Si falta algo, se crea como componente en `src/design-system/components/` y se documenta aquí, no se resuelve con estilos sueltos en la página.

---

## 2. Arquitectura

```
src/design-system/
├── theme/
│   ├── brand.config.ts     ← ÚNICA fuente de verdad del color (seeds + tinte de neutros)
│   ├── createScheme.ts     ← seeds → paletas tonales HCT → roles M3 (claro + oscuro)
│   └── ThemeProvider.tsx   ← inyecta CSS vars, modo light/dark/system, useTheme()
├── tokens/
│   ├── tokens.css          ← tipografía, forma, elevación, estados, movimiento, espaciado, layout
│   ├── base.css            ← reset + estilos base del documento
│   └── state-layer.css     ← clase .ds-state-layer (hover/focus/pressed M3)
├── components/<Nombre>/    ← <Nombre>.tsx + <Nombre>.module.css (Bento/ = BentoGrid + Tile)
├── utils/cx.ts · utils/LinkProvider.tsx (enlaza Button/Breadcrumbs con el router)
├── styles.css              ← entrada de estilos (importar una vez)
└── index.ts                ← barrel: import { Button, … } from '@ds/index'
```

Alias de importación: `@ds/*` → `src/design-system/*`.

---

## 3. Color

### 3.1 Colores institucionales → roles M3

Analizados en espacio **HCT** (Hue-Chroma-Tone) de M3:

| Institucional | HCT (H / C / T) | Rol en el sistema | Valor en modo claro | Notas |
|---|---|---|---|---|
| Guinda `#9F2241` | 11 / 67 / 36 | **primary** | `#9F2241` exacto (fidelidad) | Guinda institucional del Gobierno Federal. Contraste con blanco 7.6:1 |
| Verde federal `#235B4E` | — | **secondary** | `#235B4E` exacto (fidelidad) | Acento puntual y anillo de foco. Contraste con blanco ≥ 7:1 |
| Dorado `#BC955C` | — | **tertiary** | T40 (derivado) | El tono original no sirve para texto; se usa el T40 que genera el esquema |
| Verde salvia `#4E9A6E` (croma fijo 24) | 159 / 24 / — | **success** (semántico) | T40 → `#43664F`; contenedor `#C4ECCF` | Sustituye al verde institucional `#78B52F` (matiz lima 132, croma 66), que en badges y contenedores resaltaba demasiado. Tono pastel: on-success-container sobre su contenedor ≥ 7:1. `#78B52F` queda en `brandRaw` |
| Naranja `#ED8119` | 56 / 60 / 65 | **warning** (semántico) | T40 → `#934B00` | 2.7:1 original; ajustado a T40 |
| Bermellón `#C93100` | 33 / 83 / 45 | **error** | `#C93100` exacto (fidelidad) | Elegido para separarse del guinda (ΔE CAM16-UCS 18.3) y del naranja de advertencia (ΔE 19.5); en oscuro 7.4 / 8.0. Contraste con blanco 5.4:1. Sustituye al rojo M3 `#B3261E` (ΔE 11 con el guinda) |
| — `#2B6CB0` | — | **info** (semántico) | T40 | Azul neutro respecto a la marca |

**Croma fijo** (`chroma`): conserva el matiz del seed y genera toda la paleta con ese croma (`TonalPalette.fromHueAndChroma`), para semánticos que no deben competir con la marca.

**Fidelidad de marca** (`fidelity: true`): en modo claro el rol principal usa el tono exacto del seed en lugar del T40 estándar de M3, siempre que cumpla ≥ 4.5:1 contra blanco. En modo oscuro siempre se usa T80 (regla M3).

Los colores originales en crudo están en `brandRaw` (`brand.config.ts`) **solo para logotipos/ilustraciones**, nunca para UI. En Deuda Pública no se usa ningún logotipo hasta que SAFIN lo autorice.

### 3.2 Neutros

- Paleta `neutral` y `neutral-variant` en **gris puro** (`tintFrom: null`, croma 0): fondo de página, superficies, bordes y texto secundario no se tiñen con la marca. El color institucional queda reservado a acciones, iconos y estados.
- Configurable en `brandConfig.neutral`: `tintFrom: 'primary' | 'secondary' | 'tertiary' | null` (null = gris puro) y `chroma` (0–12).

### 3.3 Mapa de tonos por rol

Para cada paleta de acento `X` ∈ {primary, secondary, tertiary, error, success, warning, info}:

| Rol | Claro | Oscuro |
|---|---|---|
| `X` | T40 (o tono de marca con fidelidad) | T80 |
| `on-X` | T100 | T20 |
| `X-container` | T90 | T30 |
| `on-X-container` | T30 | T90 |
| `X-fixed` / `X-fixed-dim` | T90 / T80 | T90 / T80 |
| `on-X-fixed` / `on-X-fixed-variant` | T10 / T30 | T10 / T30 |

Superficies (N = neutral, NV = neutral-variant):

| Rol | Claro | Oscuro |
|---|---|---|
| `surface` / `background` | N98 | N6 |
| `surface-dim` / `surface-bright` | N87 / N98 | N6 / N24 |
| `surface-container-lowest → highest` | N100, N96, N94, N92, N90 | N4, N10, N12, N17, N22 |
| `on-surface` | N10 | N90 |
| `surface-variant` / `on-surface-variant` | NV90 / NV30 | NV30 / NV80 |
| `outline` / `outline-variant` | NV50 / NV80 | NV60 / NV30 |
| `inverse-surface` / `inverse-on-surface` | N20 / N95 | N90 / N20 |
| `inverse-primary` | P80 | P(tono claro) |

### 3.4 Reglas de uso del color

- **Encabezados:** `--ds-color-header` (blanco en claro = surface-container-lowest; en oscuro, la superficie más baja) con borde inferior outline-variant; al hacer scroll, sombra level1.
- **Fondo de página:** lienzo `--ds-color-canvas`; las regiones van en tiles `--ds-color-tile` (ver §4). Agrupar con niveles de superficie, no con colores de marca.
- **Texto:** `on-surface` (principal) y `on-surface-variant` (secundario, ayudas, labels). Nunca gris hardcodeado.
- **Bordes:** `outline-variant` para divisores y bordes decorativos; `outline` para bordes de campos interactivos.
- **Primary (guinda):** acción principal, estado activo/seleccionado, indicadores de navegación, links.
- **Secondary (morado):** **acento de marca de uso puntual** (CTA de alto impacto, destacados, iconografía de marca) y **anillo de foco de teclado**. No para estados de selección.
- **Tertiary (arena):** acentos cálidos de bajo contraste, etiquetas de categoría, ilustraciones.
- **Semánticos:** success / warning / info / error **solo** para comunicar estado, nunca decoración.
- `error` (bermellón) es exclusivo de errores y acciones destructivas. Se distingue del guinda por matiz y luminosidad, y además siempre va con icono y texto.
- Pareja obligatoria: cualquier fondo `X` lleva contenido `on-X`.

### 3.5 Modo claro / oscuro

`ThemeProvider` aplica `data-theme="light|dark|system"` en `<html>`. `system` sigue `prefers-color-scheme`. La preferencia se guarda en `localStorage` (`ds-theme-mode`). Hook: `const { mode, setMode, config, setConfig, theme } = useTheme()`.

### 3.6 Cambiar la marca

1. Editar seeds en `src/design-system/theme/brand.config.ts`.
2. Todo el sitio se regenera (roles, paletas `--md-ref-palette-{nombre}{tono}`, claro y oscuro).
3. Para probar sin tocar código: `setConfig()` en runtime (`useTheme()`). Deuda no incluye la página de catálogo (UI Kit) de SMA.

---

## 4. Contenedores · lenguaje bento

La delimitación visual del sitio se hace con **contenedores de bordes redondeados dispuestos en rejilla (bento box)** sobre un lienzo neutro. El contenedor **delimita** regiones de contenido; no decora. La separación entre bloques la da el **cambio de tono + espacio uniforme**, no sombras ni bordes.

### 4.1 Niveles (máximo 3)

| Nivel | Qué es | Superficie (claro / oscuro) | Radio | Borde / sombra |
|---|---|---|---|---|
| **0 · Lienzo** | Fondo de la página | `--ds-color-canvas` → ≈ N97 (mezcla de surface-container-low y surface) / surface | ninguno | ninguno |
| **1 · Tile** | Bloque bento: una región con un único propósito | `--ds-color-tile` → surface-container-lowest / surface-container | 20px (`--ds-container-radius`) | ninguno |
| **2 · Anidado** | Elemento repetible o subgrupo dentro de un tile (Card, grupo de campos) | Card filled/outlined | 12px (`--ds-container-radius-nested`) | según variante de Card |

En modo oscuro el tile es **más claro** que el lienzo (en M3 oscuro, más "alto" = más claro). No existe un nivel 3: más profundidad se resuelve con espaciado o `Divider`.

### 4.2 Medidas

| Token | Valor | Compact (< 600px) |
|---|---|---|
| `--ds-container-gap` (entre tiles) | 16px | 12px |
| `--ds-container-padding` (interno del tile) | 24px | 16px |
| `--ds-container-padding-dense` | 16px | 16px |
| `--ds-container-radius` | 20px (`--md-sys-shape-corner-large-increased`, M3 Expressive) | 16px |
| `--ds-container-radius-nested` | 12px | 12px |
| `--ds-container-header-gap` (header → contenido) | 16px | 16px |

La separación entre tiles es **siempre uniforme** dentro de una misma rejilla.

### 4.3 Rejilla

`<BentoGrid>`: 12 columnas en expanded (≥ 840px), 6 en medium (600–839px) y 1 en compact (< 600px, todos los tiles a ancho completo). Cada `<Tile span={n}>` ocupa n de 12 columnas; en medium ocupa `ceil(n/2)` de 6 (sobreescribible con `spanMedium`). Spans habituales: **12** (ancho completo) · **8 + 4** (contenido + apoyo) · **6 + 6** · **4 + 4 + 4** (KPIs) · **7 + 5**. Las filas se ajustan al contenido; para composiciones con alturas fijas usar `rowHeight` + `rowSpan`.

### 4.4 Variantes de tile

| Variante | Uso |
|---|---|
| `default` | El 90 % de los casos. |
| `tonal` | Información de apoyo: filtros, resúmenes laterales, contexto secundario. |
| `outlined` | Tile sobre una superficie del mismo tono, o para impresión. |
| `accent` | Destacado de marca (primary-container). **Máximo 1 por vista.** |

### 4.5 Cuándo contenerizar (solo lo necesario)

**Sí usar un tile:**
- Una región con **un único propósito**: un KPI, un formulario o sección de formulario, una lista, un mapa o una tabla.
- Contenido que se **escanea por separado**: tableros, o el detalle de un registro dividido en bloques.
- Paneles laterales de filtros o resúmenes (`tonal`).

**No usar un tile:**
- Para un **elemento suelto** (un botón, un título, un párrafo): va directo en el lienzo o en el tile padre.
- Títulos de página, tabs, breadcrumbs, app bar y **encabezados de grupo**: siempre sobre el lienzo.
- **Caja dentro de caja dentro de caja**: más de 2 niveles se resuelven con espaciado o `Divider`.
- Filas de una lista o tabla: se separan con divisores, no con una caja por fila.
- Texto largo de lectura: va en un solo tile o en el lienzo, nunca fragmentado.

### 4.6 Anatomía del tile

Header opcional (`icon` + `title` en title-medium + `subtitle` en body-small + `actions` a la derecha), seguido del contenido. Con `padding="none"` el contenido va a sangre (mapas, imágenes, tablas) y el header conserva su padding.

---

## 5. Tipografía

Familia: **Outfit** (Google Fonts, geométrica, variable 300–700), fallback `system-ui`. Monoespaciada (`--md-ref-typeface-mono`) solo para folios, líneas de captura y sellos. Escala M3 completa como tokens `--md-sys-typescale-{rol}-{tamaño}` (shorthand `font`) + `-tracking`.

| Token | Peso / tamaño / interlineado | Uso |
|---|---|---|
| display-large / medium / small | 400 · 57/64 · 45/52 · 36/44 | Héroes, cifras clave de dashboard |
| headline-large / medium / small | 400 · 32/40 · 28/36 · 24/32 | Títulos de página y sección |
| title-large / medium / small | 400 22/28 · 500 16/24 · 500 14/20 | Títulos de card, app bar, diálogos |
| body-large / medium / small | 400 · 16/24 · 14/20 · 12/16 | Texto corrido, descripciones, ayudas |
| label-large / medium / small | 500 · 14/20 · 12/16 · 11/16 | Botones, chips, etiquetas, badges |

Uso: `<Text variant="headline-small" color="on-surface-variant">`.

**Énfasis:** token `--md-ref-weight-semibold` (600) solo para títulos de sección principales (`Tile titleVariant="large"`, 24px) y nombres en tarjetas de catálogo (title-large 22px). No usar 600 en texto corrido. El tag por defecto depende de la familia (display→h1, headline→h2, title→h3, body→p, label→span); sobreescribir con `as` para respetar la jerarquía semántica.

## 6. Forma

`--md-sys-shape-corner-*`: none 0 · extra-small 4 · small 8 · medium 12 · large 16 · large-increased 20 · extra-large 28 · full.

| Componente | Forma |
|---|---|
| Button, IconButton, Switch, Badge | full |
| Chip | small (8) |
| TextField | extra-small (4) |
| **Tile (bento)** | large-increased (20) · 16 en compact |
| Card (nivel 2), Alert | medium (12) |
| Dialog | extra-large (28) |

## 7. Elevación

`--md-sys-elevation-level0…5`. **Preferir el cambio de tono de superficie** (`surface-container-*`) sobre la sombra; la sombra se reserva para elementos que flotan (cards elevated, diálogos, menús, hover de botones filled/tonal).

## 8. Estados, movimiento, espaciado y layout

- **Capas de estado** (clase `.ds-state-layer`): overlay del color del contenido. hover 8 % · focus 10 % · pressed 10 % · dragged 16 %.
- **Deshabilitado:** contenido `on-surface` al 38 %, contenedor `on-surface` al 12 %.
- **Foco:** outline 3px `secondary` con offset 2px (`:focus-visible`).
- **Movimiento:** easing `standard` / `emphasized` (+ accelerate/decelerate); duraciones short1–4 (50–200ms), medium1–4 (250–400ms), long1–2. Con `prefers-reduced-motion` las duraciones se anulan.
- **Espaciado:** rejilla de 4px → `--ds-space-{1,2,3,4,5,6,8,10,12,16}` (4…64px). No usar valores fuera de la escala.
- **Layout (window size classes M3):** compact < 600px (margen 16) · medium 600–839 (24) · expanded ≥ 840 (24) · ancho máx. 1280px · separación entre paneles 24px.
- **Z-index:** app-bar 100 · drawer 200 · dialog 300 · snackbar 400 · tooltip 500.

## 9. Desviaciones respecto a M3 (decisiones del proyecto)

| Decisión | Motivo |
|---|---|
| Fidelidad de marca: primary/secondary usan el tono exacto institucional en modo claro | Reconocimiento institucional; ambos pasan AA |
| Secondary = morado de marca (no un secondary desaturado derivado del primary) | Requisito de marca |
| Error = bermellón `#C93100` en lugar del rojo M3 | El rojo M3 se confundía con el guinda primario |
| Estados seleccionados/activos (chip filter, IconButton tonal, Button tonal primary) usan `primary-container` en vez de `secondary-container` | Secondary es un acento saturado; usarlo en selección rompería la neutralidad |
| Roles semánticos extra: `success`, `warning`, `info` con el mismo esquema de tonos que error | M3 no los define; necesarios para el dominio (estatus de créditos, capturas municipales, avisos de simulación) |
| Card por defecto `outlined` | Máxima neutralidad |
| Lenguaje bento: lienzo `surface-container` + tiles `surface-container-lowest` (en oscuro, `surface` + `surface-container`), en lugar de un fondo `surface` plano | Delimitación visual por bloques sin recurrir a sombras ni bordes |
| Riel de Progress en `outline-variant` (no `surface-container-highest`) | Mantiene el contraste sobre tiles tonales |
| TextField por defecto `outlined` | Máxima neutralidad |

---

## 10. Componentes (UI Kit)

Import: `import { Button, TextField, … } from '@ds/index'`. Los iconos son **Material Symbols Rounded** por nombre (`icon="delete"`), catálogo: https://fonts.google.com/icons

| Componente | Variantes / props clave | Cuándo usar |
|---|---|---|
| **BentoGrid** | `rowHeight`, `dense`, `as` | Rejilla de layout de toda pantalla con bloques. 12/6/1 columnas. |
| **Tile** | `span` 1–12, `spanMedium`, `rowSpan`; `variant` default · tonal · outlined · accent; `title`, `subtitle`, `icon`, `actions`, `headingLevel` 2–4, `titleVariant` medium · large (headline-small, peso 600: títulos de sección principales); `padding` default · dense · none | Bloque bento (nivel 1). Ver §4. |
| **Icon** | `name`, `size` 18/20/24/40/48, `filled`, `label` | Iconografía. Sin `label` es decorativo (aria-hidden). |
| **Text** | `variant` (escala M3), `color`, `as` | Todo texto con estilo tipográfico. |
| **Button** | `variant` filled · tonal · elevated · outlined · text; `color` primary · secondary · error; `size` small(32) · medium(40) · large(56); `icon`, `trailingIcon`, `fullWidth`, `href` (renderiza `<a>`), `ref` | filled: **1 acción principal por vista**. tonal: secundaria importante. outlined/text: baja jerarquía. `secondary` solo para CTAs de marca. `error` solo destructivas. |
| **IconButton** | `variant` standard · filled · tonal · outlined; `size`; `selected` (toggle con aria-pressed); `label` **obligatorio**; `ref`; `href` (se renderiza como enlace con el mismo aspecto, para navegación) | Acciones compactas en barras, tablas, cards. |
| **TextField** | `variant` outlined (default) · filled; `label`, `supportingText`, `errorText`, `leadingIcon`, `trailing`, `prefixText`, `suffixText`, `multiline`, `showCount`+`maxLength`, `fullWidth` | Entrada de texto. Label siempre visible (no usar placeholder como label). Unidades con `suffixText` (kg, m³). |
| **Checkbox** | `label`, `indeterminate`, `error` | Selección múltiple / aceptar condiciones. |
| **Radio** | `label`, `name` | Una opción de varias. Agrupar en `<fieldset>` + `<legend>`. |
| **Switch** | `label`, `icons` | Ajuste con efecto inmediato (sin botón Guardar). |
| **Chip** | `variant` assist · filter · input · suggestion; `selected`, `icon`, `onRemove`, `elevated` | filter: filtros de listados. input: valores capturados (tags). assist: acción contextual. |
| **Card** | `variant` outlined (default) · filled · elevated; `interactive`, `padded`, `as` | **Nivel 2**: elemento repetible (registro, ruta, entidad) dentro de un Tile. No usar como bloque de layout; para eso está Tile. |
| **Badge** | `content` (sin content = punto), `max`, `label`, children = ancla | Contadores y notificaciones sobre iconos. |
| **Divider** | `inset` none · start · middle; `vertical` | Separar grupos dentro de listas o paneles. |
| **Alert** *(propio)* | `tone` info · success · warning · error; `emphasis` subtle (default) · strong; `title`, `action`, `onClose` | Mensajes de estado persistentes en página/formulario. `strong` solo para errores bloqueantes. |
| **TopAppBar** | `variant` small · center; `navigation`, `actions` (máx. 3), `scrolled`, `sticky`, `titleAs` h1 · div, `overlay` | Barra superior de cada pantalla. Fondo `--ds-color-header` (blanco); `scrolled` conserva el fondo y añade sombra level1. |
| **Tabs** | `variant` primary · secondary; `items`, `value`, `onChange`, `idPrefix` | Cambiar entre vistas hermanas. Navegación con flechas/Home/End. Panel con `id={`${idPrefix}-panel-${id}`}`. |
| **Dialog** | `open`, `onClose`, `headline`, `icon`, `actions`, `fullScreenOnCompact` (en < 600px ocupa toda la pantalla: cuerpo con scroll y acciones fijas abajo; para formularios o preguntas largas) | Confirmaciones y decisiones que bloquean el flujo. Acciones con `Button variant="text"`. Basado en `<dialog>` nativo. |
| **Tag** | `label`, `tone` neutral · primary · info · success · warning · error; `icon` *(en Deuda: en compact el texto puede ocupar varias líneas, `max-width: 100%`)* | Etiqueta **estática** (claves, estados, "Ejemplo", "Ya lo tenemos"). Acompañar el estado con icono o texto, nunca solo color. Para acciones usar Chip. |
| **Breadcrumbs** | `items: { label, href? }[]` | Ruta de navegación en páginas de segundo nivel o más. El último elemento es la página actual (`aria-current`). Va sobre el lienzo. |
| **Skeleton** | `width`, `height`, `shape` text · block · circle | Estado de carga. Decorativo: el contenedor anuncia la carga con `aria-busy` + texto oculto. |
| **EmptyState** | `icon`, `title`, `description`, `action`, `headingLevel` | Vacíos y "sin resultados". La descripción dice qué hacer a continuación. |
| **Select** | `label`, `options`, `placeholder`, `supportingText`, `errorText`, `fullWidth` | Selección de una opción de un catálogo. `<select>` nativo (accesible y cómodo en móvil) con la anatomía de TextField outlined (label siempre flotante). |
| **MessageBanner** | `level` bloqueo · advertencia · informacion; `title`, `action` | Patrón global de **mensajes en tres niveles** del DRS para bloques/secciones. El nivel se anuncia con icono **y** texto oculto ("Bloqueo:"). Bloqueo = impide continuar; advertencia = avisa sin detener; información = contexto. |
| **InlineMessage** | `level`, `id` | El mismo patrón junto a un campo (asociar con `aria-describedby`). |
| **SegmentedButton** *(nuevo en Deuda)* | `options: { value, label, icon?, disabled? }[]`, `value`, `onChange`, `size` small · medium, `aria-label`/`aria-labelledby` | Selección única entre 2–5 opciones hermanas (tipo de periodo, gráfica/tabla, barras/circular, rol simulado). Patrón radiogroup con flechas; el seleccionado lleva check y primary-container. En compact los segmentos se estrechan; si no caben, el grupo se desplaza en su propio carril. |
| **MultiSelect** *(nuevo en Deuda)* | `label`, `options: { value, label, disabledReason? }[]`, `value`, `onChange`, `max`, `supportingText`, `onReset` + `resetLabel`, `fullWidth` | Selección múltiple de un catálogo (p. ej. entidades del comparativo). Disparador con la anatomía de TextField outlined que resume la selección; lista de Checkbox en Popover (Esc / clic fuera cierran y el foco vuelve al disparador). `max` deshabilita el resto y lo anuncia; las opciones deshabilitadas muestran su motivo. Sustituye a filas largas de chips de filtro. |
| **Hero** | `image { src, webpSrcSet, sizes, alt, focus }`, `title`, `subtitle`, `children`, `height` (default `80svh`), `credit`, `headingLevel`, `bleed`, `ref` | Encabezado de página con imagen de fondo (portadas como el catálogo). Contenedor redondeado (radio de tile). Texto claro (`neutral100`) abajo a la izquierda sobre **velo en degradado** con `--md-sys-color-scrim` (contraste AA sin depender de la foto). Imagen decorativa (`alt=""`) salvo que aporte información; servir WebP en varios tamaños desde `/public/images` con respaldo JPG. Un solo hero por página. **`bleed`** (layout público): llega a los bordes laterales y empieza justo debajo de la barra, que se mantiene **blanca** (sin `overlay` ni velo superior); solo esquinas inferiores redondeadas. En el shell autenticado (navegación lateral) el hero se mantiene contenido. |
| **Carousel** | `items: { id, content }[]`, `aria-label`, `itemLabel`, `swipeHint` | **Slider horizontal de tarjetas dentro de un contenedor.** 3 por vista en escritorio, 2 en tablet, 1 en móvil con la siguiente asomando (swipe con scroll-snap). Flechas y contador ("1–3 de 5", cuenta como visible ≥ 60 % de la tarjeta) solo si hay más tarjetas que espacio. Patrón WAI-ARIA carousel, sin autoplay; todas las tarjetas son alcanzables con Tab (el carril se desplaza al foco); si no tienen controles, el carril recibe foco para desplazarse con flechas. |
| **StepTimeline** | `items: { id, label, status: completa · actual · pendiente, description? }[]`, `aria-label` | Avance de un proceso por etapas en **línea de tiempo vertical** (no se parece a radios). Marcadores: completada = check en success-container con conector verde; en curso = guinda con halo y `aria-current="step"`; pendiente = círculo con borde. El estado siempre va también en texto. Para fechas e historial usar `Timeline`. |
| **Timeline** | `items: { id, title, time, dateTime?, description?, icon?, emphasis?, meta? }[]`, `aria-label` | Historial cronológico (lista ordenada). `emphasis` resalta eventos con cambio de estado. El orden lo decide quien la usa (en expedientes: más reciente primero). |
| **DataTable** | `columns: { id, header, cell, sortable, align, width, hideBelow medium·expanded, rowHeader }[]`, `rows`, `rowKey`, `caption` (obligatorio; `captionHidden`), `sort`, `onSortChange`, `empty`, `activeRowKey` | Tablas densas de trabajo (bandejas). `<table>` semántica: caption, `th scope`, la celda clave como `th scope="row"` y encabezados ordenables con botón y `aria-sort`. Filas de 52 px. En anchos reducidos oculta columnas secundarias (`hideBelow`) y se desplaza dentro de su propia región enfocable (`role="region"`, `position: relative` para contener el texto oculto): la página nunca se desborda. Dentro de un `Tile padding="none"`. |
| **DocumentViewer** | `src`, `mimeType`, `fileName`, `meta`, `badges`, `fallback`, `height` (default `70svh`) | Revisión de documentos en vista dividida: barra con nombre, metadatos, etiquetas y "Abrir en otra pestaña"; PDF en iframe e imágenes con `img` (con título/alt). Sin archivo o si falla la carga muestra `fallback`, que debe decir qué hacer. Contorno de nivel 2 (va dentro de un Tile). |
| **Popover** | `open`, `onClose`, `anchorRef`, `id`, `align` start · end, `width` | Superficie flotante (patrón disclosure) para menús de la app bar: perfil, notificaciones, cuenta. Cierra con Esc (devuelve el foco al ancla), clic fuera o al sacar el foco. En compact se vuelve hoja a lo ancho bajo la app bar. El ancla va en `.ds-popover-anchor` con `aria-expanded`/`aria-controls`. |
| **NavigationList** | `items: { id, href, label, icon, badge? }[]` **o** `groups: { id, label?, items }[]` *(agregado en Deuda: un solo `<nav>` con encabezado label-medium por grupo y divisor entre grupos)*, `activeId`, `aria-label`, `onNavigate` | Navegación principal del shell (lateral en escritorio, dentro de Drawer en móvil). Ítem activo en primary-container con `aria-current="page"`. |
| **Drawer** | `open`, `onClose`, `label` | Panel modal lateral (navegación en < 1024px). `<dialog>` nativo: foco atrapado, Esc y backdrop. |
| **Snackbar** | `SnackbarProvider` + `useSnackbar()(texto)` | Confirmaciones breves no bloqueantes (p. ej. "Ahora estás como Transportista"). `role=status`, 5 s. Nunca para errores que requieren acción. |
| **LinearProgress / CircularProgress** | `value` (omitir = indeterminado), `label` obligatorio | Progreso de procesos y cargas. |

### Pendientes (roadmap del UI Kit)

Autocomplete · Navigation Rail · Navigation Bar (móvil) · List / ListItem · Date Picker · Tooltip · FAB. (Segmented Button ya existe.)

---

## 11. Reglas para construir pantallas

1. Toda pantalla se compone con componentes de `@ds/index`. Estilos locales de página solo para **layout** (grid, flex, gaps con `--ds-space-*`).
2. Estructura base de una pantalla: `TopAppBar` → título de página y tabs **sobre el lienzo** → `BentoGrid` con `Tile`s. Respetar las reglas de §4.5.
3. Cero hex, cero `px` de color, cero fuentes ad-hoc en páginas. Si se necesita un estilo nuevo recurrente → nuevo componente o token.
4. Una sola acción `filled` por vista; el resto tonal/outlined/text.
5. Formularios: `TextField` outlined, `supportingText` para ayudas, `errorText` para validación, acciones al final alineadas a la derecha (Cancelar `text` + Guardar `filled`).
6. Estados del sistema (éxito, advertencia, error) con `Alert` o roles semánticos, nunca con primary/secondary.
7. Verificar cada pantalla en **claro y oscuro** y en ancho compact (< 600px). Sin scroll horizontal a **360px**.
8. Un solo `h1` por página (el de la página; la app bar usa `titleAs="div"`). Jerarquía h1 → h2 (tiles/grupos) → h3 (tarjetas/ítems) sin saltos.
9. Cada página define su `document.title` (`usePageTitle`; en Deuda lo hace el shell a partir de `routeTitles`).
10. (SMA) CTA fijo inferior en móvil: no aplica en Deuda.
11. Todo layout incluye el enlace `.ds-skip-link` "Saltar al contenido" y `useRouteFocus`: al cambiar de ruta (incluidas redirecciones) el foco va al `<main>`.
12. El nombre accesible de un control debe contener su texto visible (WCAG 2.5.3): no usar `aria-label` distinto del texto; si hace falta contexto, añadir texto `ds-visually-hidden`.
13. Nunca usar `opacity` para "deshabilitar" un contenedor con texto (rompe el contraste AA): deshabilitar los controles y explicar por qué en texto.

---

## 12. Impresión

- `@page` con márgenes de 16 × 14 mm. Lienzo y tiles pasan a blanco; los tiles se delimitan con borde gris de 1px.
- Clase `.ds-no-print` para ocultar navegación, preguntas, botones y herramientas de prototipo.
- Los tiles **sí** pueden partirse entre páginas; las unidades de contenido (un requisito, un plazo, un resumen) **no** (`break-inside: avoid`).
- Toda página imprimible añade una línea solo-impresión con fecha de consulta y el aviso "Documento informativo".

---

## 13. Patrones de Deuda Pública

### 13.1 Shell y páginas

- Arquitectura de información: `src/navegacion/mapa.ts` es la fuente única de grupos del menú, títulos y migas
  (ver `docs/entregas/AI01_arquitectura_navegacion.md`). Las migas las pinta el shell; las páginas no las repiten.
- `src/components/layout/AppLayout.tsx`: barra superior (`--ds-color-header`) con monograma, acceso persistente a **Reportes**
  (Button tonal; "Reporte ejecutivo: N" con selección; IconButton con contador en compact),
  Tag de corte activo, **selector de apariencia** (Claro / Oscuro / Sistema, `SelectorTema`) y usuario; NavigationList lateral
  (≥ 1024 px) o Drawer; título de página (h1, headline-small) sobre el lienzo; enlace "Saltar al contenido" y foco al cambiar de ruta.
- Cada pantalla: texto introductorio (body-medium, on-surface-variant) → controles (PeriodoSelector) → `BentoGrid` con `Tile`s.
  KPIs con `StatCard` (Tile dense). Tablas con el `DataTable` del DS (adaptador `src/components/ui/Table.tsx`: la primera
  columna es encabezado de fila y botón accesible cuando la fila tiene acción).
- Avisos: `Alert` (vía `InlineNotice`) o `MessageBanner` para simulación y flujo conceptual. Marca de demostración: `Tag`
  "Demostración · datos no oficiales" (icono `science`); dato oficial SHCP: Tag success "Dato oficial publicado" (icono `verified`).
- Estados de dominio siempre con `Tag` icono + texto: estatus del crédito (`EstatusBadge`), estado municipal (`EstadoTag`),
  revisión de cargas.

### 13.2 Gráficas

- `ChartFrame` es un `Tile` (`padding="none"`) con título, SegmentedButton Gráfica/Tabla, PNG/SVG (text), PDF / Excel (outlined)
  y Agregar al reporte (tonal, `aria-pressed`). Pie con Tag de origen (demostración, oficial o simulación).
- Colores por token: `--chart-1…6` (`src/index.css`) y roles M3 para ejes, rejilla, cursor y contexto (`charts/paleta.ts`).

| Slot | Claro (tile blanco) | Oscuro (tile `#1f1f1f`) |
|---|---|---|
| 1 guinda | `#9f2241` | `#b52f48` |
| 2 verde | `#0f8a70` | `#2aa898` |
| 3 azul | `#2a78d6` | `#4a8de0` |
| 4 ámbar | `#c98500` | `#b98512` |
| 5 violeta | `#6250d6` | `#8d7cf0` |
| 6 rosa | `#e87ba4` | `#cd718f` |

  Validación (`validate_palette.js`, pares adyacentes + par de cierre de la dona): claro — CVD ΔE ≥ 9.6, visión normal ≥ 18.3,
  aviso de contraste en el slot 6 (2.7:1); oscuro — banda L 0.48–0.67, CVD ΔE ≥ 13.9, visión normal ≥ 15.3, aviso de contraste
  en el slot 1 (2.7:1). Los avisos se compensan con leyenda con valores y vista de tabla en todas las gráficas.
- Exportación PNG/SVG y captura para Excel: en modo papel (tema claro), con Outfit incrustada (subconjuntos latinos) y sin
  iconos ni controles (`src/utils/exportarGrafica.ts`).

### 13.3 Documentos (papel)

- `DocumentoImprimible` lleva `.ds-papel`: roles M3 y paleta de gráficas del modo claro aunque la app esté en oscuro.
- `@media print` fija el tema claro en todo el documento; controles con `.ds-no-print` / `data-no-imprimir`.
- Todo documento sigue siendo **BORRADOR / NO OFICIAL**, con espacios de logotipo y firmas "pendiente de autorización".
