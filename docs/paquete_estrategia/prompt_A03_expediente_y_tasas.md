# Prompt A03_EXPEDIENTE_Y_TASAS · Detalle contractual y trazabilidad

**Iteración A.** Copia primero el `01_prompt_maestro_ide.md` o adjúntalo como contexto al agente.

## Instrucción para el IDE
Amplía la vista existente de un crédito sin romper crédito→disposición→pago→origen. Diseño de expediente con acreedor, registro RPU si aplica, monto contratado, banco, cuenta (con restricciones), fechas contratación/primera y múltiples disposiciones, periodos de amortización, tasa de referencia, sobretasa, vencimiento, status, fuente de pago y documentos contractuales vinculados. Crea historial de tasas/sobretasas con fecha de vigencia y anotación de modificación; al elegir corte histórico muestra el valor vigente entonces, nunca el actual en todos los años. Si faltan contratos presenta documento pendiente sin link ficticio. BBVA con 9 disposiciones es caso de prueba de estructura, NO recrees importes inventados. Agrega fichas técnicas por indicador: definición, fórmula, fuente y periodicidad.

## Entrega obligatoria
Explica qué existe y qué se añadió, rutas afectadas, demo manual en 5 pasos, tests ejecutados, edge cases, dependencias y pendientes de validación. Actualiza la fila A03 en el checklist sin marcar `Validado SAFIN` automáticamente.
