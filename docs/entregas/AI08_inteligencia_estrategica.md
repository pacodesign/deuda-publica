# AI08 · Inteligencia estratégica interpretable

27 de octubre de 2026 · Rama `feat/deuda-inteligencia-interpretable`, creada desde `feat/deuda-universos`.

**Estado:** implementado localmente en rama; pruebas de cálculo y renderizado y build correctos. Pendientes: revisión visual/interactiva en navegador, revisión interna y validación de interpretación con Víctor y Julia. Sin aprobación institucional registrada.

## Problema y criterio de diseño

Las cuatro capacidades estratégicas ya estaban implementadas. Las pantallas presentaban mucho detalle metodológico junto al dato y dejaban al usuario la tarea de interpretar las cifras. El comparativo explicaba la posición en un párrafo largo, el costo no tenía una lectura inmediata del periodo consultado y la simulación obligaba a recordar resultados anteriores para comparar choques de tasa.

Se aplica esta secuencia: **pregunta de consulta → nombre y valor del indicador → unidad, periodo y naturaleza → interpretación y límite principal → definición y fuente desplegables → tabla, ficha y exportación**. La lectura permanece al cambiar de gráfica a tabla. La fuente y el método se pueden profundizar sin ocupar la misma jerarquía que el valor.

## Implementación

### Sistema de Alertas

- Conserva los tres porcentajes publicados y los mismos rangos/códigos. No añade umbrales ni semáforos propios.
- El resultado principal muestra el **código oficial**. La lectura verbal se identifica como **etiqueta deducida** y pendiente de validación.
- Cada indicador explicita porcentaje, medición y alcance temporal: saldo/compromisos al cierre frente a ingresos de doce meses, o servicio e ingresos de doce meses.
- Interpretación y límite visibles; definición, periodo y enlace directo al archivo SHCP desplegables.
- El recálculo propio queda en un detalle separado, con coincidencia/diferencia e insumos. No sustituye el dato publicado.
- La medición sin archivo se llama **«sin archivo / no disponible en el prototipo»**. Tener dos publicaciones incorporadas no permite afirmar que SHCP no haya publicado otra. Se corrige también la nota del reporte que afirmaba eso.

### Comparativo interestatal

- Por indicador se destacan **valor de Campeche**, **mediana nacional** y **posición de menor a mayor**, con el mismo universo y resultados que antes.
- Se distingue el dato SHCP de las referencias calculadas (posición y mediana), en pantalla y pie de imagen.
- La interpretación explica menores/mayores, empates, exclusión de entidades sin dato y que cambiar la selección no cambia la referencia nacional. El lugar no se presenta como calificación.
- Se aclara la lectura de valores negativos del tercer indicador y el carácter deducido de las etiquetas de rango.
- Se conservan selección de hasta cinco entidades, franja nacional de puntos, foco/tooltip, tabla y exportaciones.

### Costo financiero

- Resumen del **periodo elegido**: intereses y capital pagados en MXN, con meses efectivamente disponibles. Comisiones/otros costos permanecen **sin información**, no cero.
- Se distingue ese resumen de la **serie histórica**, que puede comenzar antes del rango elegido. La serie sigue usando sus propios cierres y granularidad existentes.
- La lectura de las gráficas explica por qué una tasa al cierre y una tasa implícita del periodo pueden diferir. Se añaden definiciones de tasa ponderada, sobretasa ponderada, TIIE, sobretasa e integrada con unidades y límites.
- Se conserva la separación entre gráficas de MXN y % anual, sin doble eje, y la alternativa tabular.
- Se explicita **× 100** en el texto explicativo del porcentaje de tasa implícita. El motor ya lo hacía; ningún cálculo cambia.
- Los enlaces al expediente conservan `?periodo=`.
- Si todavía no hay un cierre de la serie para la granularidad elegida, se conserva el resumen y el detalle por crédito. Antes, la ausencia de serie ocultaba toda la información aunque hubiera pagos del mes.

### Proyección y simulaciones

- Se mantienen los mismos choques, horizontes, calendario, exclusiones y fórmulas.
- Los supuestos fijos siguen visibles. La base se identifica como dato de demostración; se explica **100 pb = 1 pp** y que el choque se mantiene durante el horizonte.
- Los tres indicadores explican alcance, interpretación y límite. «Créditos que liquidarían» explicita que el denominador solo cuenta créditos incluidos.
- Se muestra el contraste del escenario elegido frente a **0 pb con el mismo horizonte**, ambos calculados mediante `proyectar`. Es una comparación de resultados existentes, sin otro modelo ni indicador de riesgo.
- Se conservan las barras mensuales; leyendas y tooltip llaman al tramo pasado **histórico simulado** y al futuro **simulación**, evitando sugerir que el pasado contiene pagos reales.
- La tabla conserva el desglose por crédito y añade un detalle mensual desplegable con origen explícito.
- La comparación contra 0 pb y el detalle mensual son consultas de pantalla. Los formatos PDF/Excel existentes mantienen escenario por crédito, supuestos y exclusiones. No se incorpora un formato institucional nuevo.

### Navegación y componentes

- `NavegacionEstrategica` reutiliza los cuatro destinos del grupo global **Inteligencia**, marca el actual y presenta la pregunta que atiende cada capacidad. Reemplaza las pestañas duplicadas de Alertas/Comparativo.
- Los enlaces usan el proveedor del router existente para conservar el periodo compartido. Las excepciones temporales de Alertas y Proyección permanecen explícitas.
- `LecturaIndicador` e `IndicadorEstrategico` reutilizan el design system y los elementos nativos `<details>`, `<summary>` y `<dl>`.
- `ChartFrame` admite lectura común a gráfica/tabla y naturaleza mixta para valores oficiales con referencias calculadas.
- **Inicio y los métodos de datos permanecen iguales.** En `src/data/reportes/bloques.ts` solo cambian textos y encabezados para que las tablas/exportaciones mantengan las mismas distinciones de fuente.

## Matriz entregada

[Matriz de indicadores y validación con Víctor y Julia](../matriz_indicadores_validacion_victor_julia.md): 18 filas de indicadores y referencias, con medida, periodo, interpretación, origen y límites; 10 decisiones para cerrar con evidencia e interlocutores propuestos. Todas permanecen pendientes.

## Verificación

- `npm test`: **212/212**, 25 archivos. Incluye las 203 pruebas anteriores y 9 casos de integración de renderizado:
  - valores oficiales, códigos y recálculo separado en 1T/2T;
  - posición y mediana de los tres indicadores en ambas mediciones;
  - costo parcial, periodo sin datos y corte temprano sin cierre de serie;
  - valores de proyección, base independiente del periodo consultado y escenario 0 pb;
  - los cuatro destinos de la navegación y destino actual.
- `npm run build`: correcto. Continúa la advertencia preexistente de tamaño de bundles.
- `git diff --check`: correcto.
- `vitest.config.ts` permite resolver `@material/material-color-utilities` mediante Vite para renderizar los componentes reales en las pruebas. No se simulan componentes ni motores financieros.
- **Revisión visual/interactiva no ejecutada:** el intento de abrir Chrome mediante Computer Use devolvió `Computer Use permissions are not granted`. No se afirma validación visual de escritorio/móvil, foco, descargas ni ausencia de errores de consola. Las pruebas de renderizado no sustituyen esas comprobaciones.

## Recorrido de aceptación pendiente en navegador

1. Abrir `/#/alertas?periodo=2026-Q2`: distinguir código, etiqueta deducida y porcentajes oficiales; desplegar fuente y recálculo. Cambiar a la medición sin archivo y comprobar el estado vacío.
2. Abrir `/#/alertas?vista=comparativo&periodo=2026-Q2`: leer lugar/denominador, cambiar selección y verificar que la posición y mediana nacionales no cambian; contrastar gráfica/tabla.
3. Abrir `/#/costo?periodo=2026-Q3`: comprobar julio–agosto como cobertura parcial, contraste con la serie histórica, tablas de tasas y enlace al expediente con el mismo periodo.
4. Abrir `/#/proyeccion?periodo=2025`: identificar la base fija de agosto de 2026. Elegir +100 pb y después −100 pb; comprobar contraste con 0 pb en el mismo horizonte, capital constante, restablecer y tabla mensual.
5. Repetir en 360 px y tema oscuro; recorrer desplegables y puntos con teclado; comprobar PNG/SVG y PDF/Excel con fuentes, supuestos y etiquetas correctas. La comparación 0 pb no se ofrece como nuevo reporte institucional.
6. Con Víctor y Julia, pedir respuestas a las cinco preguntas por indicador y registrar evidencias en la matriz.
