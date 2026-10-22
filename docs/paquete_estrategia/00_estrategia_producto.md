# Estrategia de producto · Deuda Pública SAFIN
Versión 2 · 21 octubre 2026 · Documento de trabajo, no alcance autorizado

## Norte del producto
Plataforma web que **consolida y permite consultar** deuda pública (capa 1), **interpreta y compara** sostenibilidad/costo (capa 2) y **facilita seguimiento y actuación** (capa 3), con **previsualización y exportación transversal de reportes ejecutivos e institucionales** en Excel y PDF.

No reemplazar el descubrimiento previo ni el flujo validado. Conservar crédito → disposición → pago → origen. Las pantallas, fórmulas y umbrales del handover de Víctor son insumos propuestos; no equivalen a validación SAFIN ni a cifras oficiales. No presentar ninguna exportación como documento oficialmente aprobado si no existe flujo de firma/autorización.

## Evidencia
- 13 oct, validación con Geovanni: consulta general útil; exigencias de corte mensual/trimestral/anual y personalizado, separación saldo a corte vs acumulado de capital/intereses, composición por acreedor/tipo/crédito en gráficos exportables, saldos interanuales, fichas contractuales, periodos históricos de sobretasas, fichas técnicas, disposición múltiple (BBVA), trazabilidad y formato 02 de disciplina financiera. Diferencias entre cifras del prototipo y las cotejadas por el área: **no validación numérica**.
- 20 oct, conversación con Víctor: propuesta de indicadores, interpretación relativa, Sistema de Alertas y comparativos entre entidades, siempre sujetos a interés del usuario, disponibilidad y reproducibilidad.
- 21 oct, handover: fuentes F1–F13, diccionario, trazabilidad, reglas, validaciones, mock de 14 pantallas y pendientes. Parte del mock usa datos simulados / referencias a otras entidades: usar etiquetas claras.
- Norma: idea de recepción municipal mensual mediante formulario. Hipótesis para descubrir, no proceso aprobado.

## Estrategia en cuatro iteraciones
**A — Núcleo operativo validado (ahora).** Preservar pantallas existentes; corregir filtros y semántica de indicadores; sumar gráficos de composición, comparaciones, detalles contractuales, historial de tasas, fichas técnicas, formato institucional y exportación/revisión. Validar con Geovanni antes de declarar completo.

**B — Valor estratégico interpretable (paralela a A).** Orden: B1 valores publicados del Sistema de Alertas (y solo si se demuestra, cálculo preliminar propio separado); B2 comparativos entre estados usando misma definición y corte; B3 costo financiero histórico; B4 proyección de pagos con supuestos visibles. Simuladores de riesgo avanzados, coberturas y refinanciamiento quedan fuera de primer corte. Validar con Víctor, Julia y responsables de datos.

**C — Captura y seguimiento municipal (conceptual).** SAFIN abre periodo → invita enlace municipal → enlace identifica financiamientos y registra saldo inicial, disposiciones, amortizaciones, intereses, otros costos y saldo final, con evidencia y declaración sin movimientos → envía → SAFIN valida/observa → subsana → se congela versión → integra vista trimestral y exporta. La periodicidad mensual, campos, rol y obligatoriedad son hipótesis; confirmar contra flujo y normativa aplicables.

**D — Consolidación para implementar (posterior).** Arquitectura, autenticación, ingestión, permisos, pruebas, seguridad y publicación. Desde A/B/C mantener la documentación técnica mínima de cada dato, fórmula, versión y evidencia.

## Política transversal de reportes
Desde cada bloque reportable: previsualizar con fecha de corte y filtros; seleccionar tablas y gráficos; exportar gráficos individualmente; crear Excel tabular utilizable y PDF legible con identidad Gobierno de Campeche/SAFIN. Mantener fecha de generación, periodo, unidades, definiciones, fuentes, estado de validación y advertencias de datos simulados. Las plantillas y autorización final las valida SAFIN; no usar logos improvisados en documentos supuestamente oficiales.

## Límites
No cambiar totales por aproximaciones; no sumar saldos entre periodos; flujos son sumas por periodo y saldos son existencias al corte; no inventar tasas históricas, contratos, municipios, índices, semáforos o percentiles. No inferir que el área municipal responsable se llama Dirección de Deuda; usar Enlace municipal hasta confirmar.

## Fuentes internas
Transcripción 13 oct; transcripción 20 oct; `handover_deuda_estatal/00_README.md`, `02_fuentes.md`, `03_trazabilidad.md`, `07_reglas_de_calculo.md`, `08_validaciones_y_calidad.md`, `09_especificacion_pantallas.md`, `10_supuestos_y_pendientes.md`; repositorio `pacodesign/deuda-publica`, rama main. Trabajar en rama separada y abrir PR; no sobrescribir main.
