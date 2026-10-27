# AI02 · Inicio como panorama ejecutivo

**Estado:** implementado en rama `feat/deuda-inicio-ejecutivo` (creada desde `feat/deuda-navegacion`). QA técnico automatizado OK; **falta revisión interna**. No validado por SAFIN.
**Fecha:** 2026-10-27 · **Commit:** `3409944`

## Preguntas que responde Inicio sin navegar

| Pregunta | Dónde | Cifra (agosto 2026, demostración) |
|---|---|---|
| ¿Cuál es el saldo total de deuda al corte? | Nivel 1 · Saldo insoluto total | $1,136,120,264.15 MXN al cierre de agosto de 2026 |
| ¿Cuánto se ha pagado de capital en el periodo? | Nivel 2 · Amortizaciones de capital | $26,525,244.75 MXN, pagado de agosto de 2026 |
| ¿Cuánto se ha pagado de intereses en el periodo? | Nivel 2 · Intereses pagados | $5,203,361.93 MXN, pagado de agosto de 2026 |
| ¿Cómo se distribuye y cómo ha evolucionado? | Nivel 3 · tablas por acreedor y tipo de banca + evolución | Las tablas cuadran con el saldo total |
| ¿Dónde consulto desgloses y reportes? | Nivel 4 · Consultar y reportar + enlaces en cada cifra | — |

Las cifras son las mismas que mostraba la versión anterior (verificado en navegador). No se agregó ningún cálculo: todo sale de `resumenPeriodo`, `composicionAcreedorConCreditos`, `composicionPorCategoria` y `evolucionSaldoTotal`.

## Estructura

```
Contexto ── selector de periodo + aviso del estado del periodo (completo / parcial / sin corte)
Nivel 1 ── Saldo insoluto total · al cierre de <mes>          [Existencia al cierre] [Demostración]
           $1,136,120,264.15 MXN  (display, 52 px)
           9 créditos vigentes o próximos a vencer · (variación vs diciembre anterior, si se activa)
           → Composición · Créditos y expedientes
Nivel 2 ── Pagado en el periodo · <periodo>      "Flujos: suma de los pagos de N meses · pesos (MXN)"
           [Amortizaciones de capital  $… MXN]   [Intereses pagados  $… MXN]   → Consultar por banco o crédito
Nivel 3 ── Distribución y evolución del saldo      "Saldo insoluto al cierre de <mes> · pesos (MXN)"
           [Por acreedor: tabla con créditos, saldo, %, total]  [Por tipo de banca: tabla con total]
           [Evolución del saldo: gráfica | tabla, 24 cierres mensuales]
Nivel 4 ── Consultar y reportar: Créditos y expedientes · Saldos, pagos e intereses · Reporte ejecutivo · Reportes institucionales
```

## Decisiones de diseño

1. **El saldo total es el único dato dominante.** Va en tipografía display (52 px en escritorio, 30 px en móvil), seminegrita y con cifras tabulares. Es la respuesta a la primera pregunta y el número contra el que se leen los demás. "Créditos activos" pasa a texto de apoyo dentro del mismo bloque: da contexto al saldo, pero no es una de las tres variables principales, así que deja de ser una tarjeta propia.
2. **Existencias y flujos están separados en el espacio y en el lenguaje.** El saldo lleva la etiqueta "Existencia al cierre · no se suma entre periodos". Capital e intereses tienen su propio encabezado de nivel, que nombra el periodo y aclara "Flujos: suma de los pagos de N meses". En un trimestre parcial, el saldo dice "al último cierre disponible" y el aviso del periodo sigue arriba.
3. **Unidad y periodo junto a cada cifra.** "MXN" va pegado al número en un tono secundario. Cada flujo repite "Pagado de <periodo>", así ninguna cifra queda sin contexto si se lee suelta o se captura.
4. **Tablas en lugar de barras para la distribución.** Con 6 acreedores y 2 tipos de banca, una tabla da cifras exactas, alineadas a la derecha y con un total que cuadra con el saldo del nivel 1. Eso da más certeza que una gráfica. Una barra proporcional pequeña acompaña al porcentaje sin sustituirlo, y se oculta en móvil. La evolución sí queda como gráfica, porque ahí lo que importa es la tendencia, pero tiene vista de tabla con los 24 cierres.
5. **Menos tarjetas, menos gráficas.** Antes había 4 tarjetas KPI de igual peso, 2 gráficas y accesos rápidos. Ahora hay 1 bloque dominante, 2 de flujos, 2 tablas, 1 gráfica y 4 accesos. Las tablas reemplazan las barras de composición, y las gráficas completas se quedan en Composición.
6. **Cada cifra lleva a su detalle.** Saldo → Composición y Créditos. Flujos → consulta de pagos. Cada acreedor → explorador filtrado por banco. Cada tipo de banca → explorador filtrado por tipo. Reportes → nivel 4 y botón persistente de la barra. Los enlaces de fila son botones que se activan con el teclado.
7. **Estado de los datos siempre visible.** El corte activo aparece en la barra y en el subtítulo de la página. El estado del periodo (completo, parcial o sin corte) está arriba. La marca "Demostración · datos no oficiales" va junto al saldo y al pie.
8. **Sin indicadores nuevos en el nivel principal.** No se agregaron servicio de la deuda, tasas, Sistema de Alertas ni proyección. Esos ya tienen su lugar en Inteligencia, y meterlos competiría con las tres variables pedidas.
9. **Comparación opcional, sin colores de juicio.** "Comparar con año anterior" agrega la variación en texto, en el mismo tono que el resto, porque subir o bajar no es bueno ni malo por sí mismo.

## Pruebas

- `npm test`: 149/149. `npm run build`: OK.
- En navegador:
  - Las cifras de agosto de 2026 son idénticas a las de la versión anterior.
  - La comparación contra diciembre de 2025 da −$218,701,958.05 (−16.1 %), igual que en Composición.
  - Enlaces: BBVA → `/deuda?banco=BBVA`; Banca de desarrollo → `/deuda?tipo=…` (5 créditos); Reportes institucionales → `/reportes`. La vista de tabla de la evolución muestra 24 filas.
- 360 px en modo oscuro con el trimestre parcial: sin scroll horizontal. Las dos tablas caben (en móvil se oculta la columna "Créditos con saldo").

## Riesgos y pendientes

- "Créditos vigentes o próximos a vencer" (nivel 1) y "Créditos con saldo" (tabla) son definiciones distintas. Hoy suman lo mismo (9), pero pueden diferir en otros cortes. Conviene validar con Geovanni cuál mostrar.
- La evolución cubre hasta 24 cierres antes del corte. Para periodos más largos sigue estando Histórico.
- Falta validar con usuarios el orden de los niveles y si el nivel 4 debe incluir Formato 02 como acceso directo.
