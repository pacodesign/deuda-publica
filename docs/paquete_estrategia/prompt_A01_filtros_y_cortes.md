# Prompt A01_FILTROS_Y_CORTES · Consulta temporal y semántica de cifras

**Iteración A.** Copia primero el `01_prompt_maestro_ide.md` o adjúntalo como contexto al agente.

## Instrucción para el IDE
Implementa, reutilizando el selector de corte actual, filtros por mes, trimestre, año y rango personalizado en tablero y consultas. Separa **saldo insoluto al cierre** (stock final) de **amortizaciones/intereses del periodo** (flujos acumulables). Añade comparación opcional vs año anterior. Indica explícitamente cortes publicados y no disponibles; evita sugerir saldo del mes hasta que exista el pago/corte correspondiente. Conserva la selección al navegar cuando sea apropiado. Pruebas: Q3 = suma julio+agosto+septiembre en flujos, pero saldo = septiembre; año parcial = enero al último cierre; fechas inválidas; vacío. No inventes cierre mensual ni cifras.

## Entrega obligatoria
Explica qué existe y qué se añadió, rutas afectadas, demo manual en 5 pasos, tests ejecutados, edge cases, dependencias y pendientes de validación. Actualiza la fila A01 en el checklist sin marcar `Validado SAFIN` automáticamente.
