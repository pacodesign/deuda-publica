# Prompt B01_SISTEMA_ALERTAS · Indicadores SHCP con interpretación

**Iteración B.** Copia primero el `01_prompt_maestro_ide.md` o adjúntalo como contexto al agente.

## Instrucción para el IDE
Prototipa una vista ejecutiva para tres indicadores del Sistema de Alertas distinguiendo **dato oficial publicado** de **estimación calculada localmente**. Reutiliza exactamente las definiciones documentadas en handover `07_reglas_de_calculo.md` solo tras revisar sus pendientes `10_supuestos_y_pendientes.md`; si no es verificable la fórmula/dato, muestra No disponible, no un semáforo inventado. Fuente, periodo, fecha publicación, unidad, numerador/denominador, metodología y explicación «qué significa» por indicador. No confundas indicador ilustrativo con determinación normativa. Exponer umbrales solamente si están corroborados para periodo/tipo de sujeto. Agrega vista/exportación ejecutiva; pruebas de faltantes y periodo comparable.

## Entrega obligatoria
Explica qué existe y qué se añadió, rutas afectadas, demo manual en 5 pasos, tests ejecutados, edge cases, dependencias y pendientes de validación. Actualiza la fila B01 en el checklist sin marcar `Validado SAFIN` automáticamente.
