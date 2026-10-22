# Checklist vivo · Deuda Pública · v2
Fecha de arranque: 21 octubre 2026. **Ninguna tarea se considera implementada por el hecho de estar descrita aquí.**

## Estados y compuertas
`Propuesto` → `Diseñado` → `Implementado en rama` → `QA técnico` → `Validación interna` → `Validado SAFIN` → `Listo para handoff`.
Cada elemento requiere evidencia (PR/commit, demo/captura, caso de prueba, quién validó/fecha). No confundir aprobado por el equipo interno con validado por Geovanni/Julia. Las tareas D quedan diferidas.

## Tablero de trabajo
| ID | Entregable | Iteración | Estado inicial | Validación de aceptación | Evidencia / enlace | Decisión / bloqueo |
|---|---|---|---|---|---|---|
| A01 | Filtros de fechas y semántica saldos/flujos | A | Implementado en rama (QA técnico automatizado OK; falta revisión interna) | Geovanni; Q3, rangos y números | Rama `feat/deuda-iteracion-A`, commits `61d216c`…`5c5b078`; 21 pruebas Vitest + build OK; capturas Q3 parcial/completo, sin corte, comparativo, móvil (2026-10-21) | Validar con Geovanni: periodo parcial muestra flujos disponibles y saldo al último cierre; comparación nominal (sin INPC); rango por mes; cortes publicados = meses cargados. Detalle de crédito y reportes aún usan corte actual (A03/A04) |
| A02 | Gráficas composición/exportación | A | Implementado en rama (QA técnico automatizado OK; falta revisión interna) | Geovanni; porcentajes, desagregación créditos, PNG | Rama `feat/deuda-iteracion-A`, commits `5760104`…`3f38532`; 30 pruebas Vitest + build OK; prueba automatizada de descarga PNG/SVG, tooltip, tabla y "Agregar al reporte"; entrega `docs/entregas/A02_graficas_exportables.md` (2026-10-21) | Validar con Geovanni: barras en lugar de pastel; color por tipo de banca; comparativo vs diciembre anterior. La selección "Para reporte" se consume en A04 |
| A03 | Expediente, documentos, tasas y fichas | A | Implementado en rama (QA técnico automatizado OK; falta revisión interna) | Geovanni; tasa histórica y múltiples disposiciones | Rama `feat/deuda-iteracion-A`, commits `e6b4374`…`061e0d5`; 39 pruebas Vitest + build OK; prueba en navegador de tasa al corte (BX 537: 9.55 % jun-25 → 9.70 % jul-25), BBVA 9 disposiciones, ficha técnica y página de fichas; entrega `docs/entregas/A03_expediente_y_tasas.md` (2026-10-21) | Validar con Geovanni: campos del expediente, historial real de sobretasas, estructura de disposiciones vs archivos (BX 254 y BX 120 difieren), fichas técnicas. Faltan datos reales: fuente de pago, cuenta, documentos |
| A04 | Previsualización PDF/Excel institucional | A | Implementado en rama (QA técnico automatizado OK; falta revisión interna) | SAFIN; cifras iguales, formato 02, identidad aprobada | Rama `feat/deuda-iteracion-A`, commits `c77f03f`…`807979c`; 55 pruebas Vitest (incluye igualdad modelo = celdas Excel) + build OK; PDF generados con impresión de Chrome (Formato 02 Q2 y Q3 2026, reporte ejecutivo) y Excel descargados; entrega `docs/entregas/A04_reportes_institucionales.md` (2026-10-21) | Validar con SAFIN: Formato 02 interno vs LDF F2, exclusión de bonos cupón cero, imagen institucional y firmantes, plantilla final. Todo sale como BORRADOR |
| B01 | Indicadores Sistema Alertas | B | Implementado en rama (QA técnico automatizado OK; falta revisión interna) | Víctor + Julia; interpretación y fuente reproducible | Rama `feat/deuda-iteracion-B` (desde A), commits `6bf37ce`…`86ca165`; 67 pruebas Vitest + build OK; fuentes SHCP 1T/2T 2026 con SHA-256 en `docs/fuentes/shcp/`; prueba en navegador y PDF del reporte; entrega `docs/entregas/B01_sistema_alertas.md` (2026-10-21) | Validar con Víctor/Julia: ind3 2T y ind1–3 1T no se reproducen; ILD distinto entre archivos (P-04); etiquetas de códigos deducidas; umbrales P-01 |
| B02 | Comparación interestatal | B | Implementado en rama (QA técnico automatizado OK; falta revisión interna) | Julia; cortes comparables, fuente oficial | Rama `feat/deuda-iteracion-B`, commits `af7ca23`…`ad66c99`; 76 pruebas Vitest + build OK; prueba en navegador (selección, Tlaxcala deshabilitada, tooltip, PNG, reporte PDF); entrega `docs/entregas/B02_comparativo_estatal.md` (2026-10-21) | Validar con Julia: selección de entidades de referencia, mediana como referencia, lectura de la posición. Solo 1T y 2T 2026 cargados |
| B03 | Costo financiero | B | Implementado en rama (QA técnico automatizado OK; falta revisión interna) | Geovanni + Víctor; tasas/costos históricos | Rama `feat/deuda-iteracion-B`, commits `735cd82`…`bbb92d6`; 87 pruebas Vitest + build OK; prueba en navegador, PDF y Excel del reporte; entrega `docs/entregas/B03_costo_financiero.md` (2026-10-21) | Validar: historial real de tasas y sobretasas, comisiones (sin dato), convención días/360 (el prototipo usa tasa/12), uso de la tasa implícita |
| B04 | Proyección básica | B | Implementado en rama (QA técnico automatizado OK; falta revisión interna) | Víctor; supuestos y carácter ilustrativo | Rama `feat/deuda-iteracion-B`, commits `3100a21`…`44debaa`; 95 pruebas Vitest + build OK; prueba en navegador (sensibilidad +100 pb, restablecer, reporte PDF y Excel); entrega `docs/entregas/B04_proyeccion_basica.md` (2026-10-22) | Validar con Víctor: supuestos, horizonte, convención días/360, tablas de amortización contractuales, trayectoria de TIIE (P-09) |
| C01 | Formulario municipal | C | Implementado en rama (QA técnico automatizado OK; falta revisión interna) | SAFIN/municipio; campos y periodicidad | Rama `feat/deuda-iteracion-C` (desde B), commits `75cc996`…`a4bfb9a`; 110 pruebas Vitest + build OK; prueba de extremo a extremo en navegador (abrir periodo, invitación sin envío, captura con diferencia, recarga y retoma, envío simulado, "sin deuda"); entrega `docs/entregas/C01_captura_municipal.md` (2026-10-22) | Validar con SAFIN: periodicidad, campos, rol del Enlace, obligatoriedad, catálogo de municipios, tolerancia de conciliación |
| C02 | Revisión y consolidación municipal | C | Propuesto | SAFIN; correcciones, faltantes y cierre | — | — |
| D01 | Handoff técnico | D | Propuesto | Equipo técnico; fuentes, control y seguridad | — | — |

## Checklist transversal por historia
- [ ] Problema y usuario vinculados con hallazgo real o hipótesis etiquetada.
- [ ] Fuente, corte temporal, unidades y definiciones visibles.
- [ ] Datos demo señalados sin ambigüedad; sin cifras oficiales inventadas.
- [ ] Interacción y navegación existentes preservadas.
- [ ] Gráfica/tabla accesible y exportable cuando el contenido sea reportable.
- [ ] PDF/Excel reproducen los mismos filtros y cifras; salida institucional en BORRADOR si no está validada.
- [ ] Casos vacío, error, límites, diferentes créditos/periodos probados.
- [ ] Build/test/lint ejecutado o ausencia documentada.
- [ ] PR/commit, capturas o grabación de demo registrados.
- [ ] Revisión interna registrada con responsables y fecha.
- [ ] Feedback de Geovanni / Julia / Víctor / SAFIN registrado según corresponda.
- [ ] Pendientes y decisiones de alcance actualizados.

## Registro de decisiones
| Fecha | ID | Decisión | Solicitante | Responsable | Evidencia | Impacto |
|---|---|---|---|---|---|---|
| 2026-10-21 | GENERAL | Se priorizan A y B en paralelo; C conceptual; D después | Equipo de producto, propuesta de trabajo | Por asignar | Esta estrategia | Alcance provisional |
| 2026-10-21 | A (todas) | Se agrega Vitest para pruebas de reglas de corte y cálculo | Paco Reyes | Paco Reyes | Rama `feat/deuda-iteracion-A` | Nuevo script `npm test` |
| 2026-10-21 | A02, A04 | Exportación: `html-to-image` (PNG/SVG), `exceljs` (Excel con celdas reales), PDF vía impresión del navegador + CSS de impresión | Paco Reyes | Paco Reyes | Rama `feat/deuda-iteracion-A` | Dependencias nuevas; se instalan al implementar cada prompt |
| 2026-10-21 | A (todas) | Sin transcripciones 13 y 20 oct disponibles; se trabaja con `00_estrategia_producto.md` y handover de Víctor | Paco Reyes | Paco Reyes | — | Hallazgos citados de forma indirecta |
| 2026-10-21 | A02, A04 | Identidad visual basada en la paleta guinda del Gobierno Federal, sin logos por ahora; priorizar neutros para lectura de datos | Paco Reyes | Paco Reyes | — | Espacio de imagen institucional queda como pendiente de autorización |
| 2026-10-21 | A04 | Formato 02 de disciplina financiera se toma de una hoja de los Excel en `Archivos deuda pública/` (fuera del repo) | Paco Reyes | Paco Reyes | Por ubicar hoja exacta | Referencia de estructura, no de cifras |
| 2026-10-21 | A03 | Historial de tasas/sobretasas como mock declarativo etiquetado DEMO; BBVA con 9 disposiciones sin importes inventados | Paco Reyes | Paco Reyes | — | Requiere datos reales antes de validar |
| 2026-10-21 | A02 | Gráficas en pantalla nueva "Composición"; botón "Agregar al reporte" desde A02, consumido en A04 | Paco Reyes | Paco Reyes | Rama `feat/deuda-iteracion-A` | Nueva entrada en el menú |
| 2026-10-21 | A02 | Paleta de gráficas guinda `#9F2241` + verde `#0F8A70` (validada en luminosidad, croma, daltonismo y contraste); barras horizontales en lugar de pastel | Equipo de producto | Paco Reyes | `src/components/charts/paleta.ts` | Pastel queda como opción si Geovanni lo pide |
| 2026-10-21 | A03 | BBVA: 9 disposiciones del archivo fuente en el expediente; las 6 sin datos aparecen sin importes (no se inventan) | Paco Reyes | Paco Reyes | `src/data/expediente.ts` | Ningún saldo cambia |
| 2026-10-21 | A03 | Dos cambios de sobretasa ilustrativos (BX 537 jul-2025 0.55→0.70; Santander 800 nov-2024 0.40→0.32); intereses usan la sobretasa vigente del mes | Paco Reyes | Paco Reyes | `src/data/seed.ts`, `src/data/tasas.ts` | Intereses 2026 (ene–ago): $49,667,283.00 → $49,639,254.20 (−$28,028.80); Q3 2026: $10,760,868.19 → $10,752,263.03 |
| 2026-10-21 | A03 | Fichas técnicas en página propia y con botón ⓘ en cada indicador | Paco Reyes | Paco Reyes | `src/data/fichasTecnicas.ts` | Nueva entrada en el menú |
| 2026-10-21 | A04 | "Formato 02" = hoja interna "Formato 02" de `05 Reporte 2T2026 General` (incluye apartado municipal); LDF F2 queda como posible extensión | Paco Reyes | Paco Reyes | `src/data/reportes/formato02.ts` | Se elimina la tarjeta "Servicio de la deuda" del formato anterior |
| 2026-10-21 | A04 | Bonos cupón cero en sección propia, fuera del consolidado del Formato 02 (nota 3 del formato real), con línea de conciliación; el resto de la plataforma no cambia | Paco Reyes | Paco Reyes | `src/data/reportes/formato02.ts` | Consolidado del formato ≠ saldo total de la plataforma por $350 M (BCC); validar con Geovanni |
| 2026-10-21 | A04 | Formato 02 trimestral con flujos acumulados de enero al corte; trimestre en curso con último cierre y marca de parcial | Paco Reyes | Paco Reyes | — | — |
| 2026-10-21 | B | Rama `feat/deuda-iteracion-B` creada desde `feat/deuda-iteracion-A` (B depende de A); sin PR a `main` hasta la revisión | Paco Reyes | Paco Reyes | — | Merge de A antes que B |
| 2026-10-21 | B01 | Fuente: archivos oficiales de SHCP (Sistema de Alertas 1T y 2T 2026) versionados en `docs/fuentes/shcp/`; datos etiquetados como oficiales, separados de los de demostración | Paco Reyes | Paco Reyes | `docs/fuentes/shcp/README.md` | Primer dato real en el prototipo |
| 2026-10-21 | B01 | Recálculo propio con variables publicadas por SHCP, separado del dato oficial; sin semáforo propio; umbrales solo en fichas como referencia pendiente (P-01) | Paco Reyes | Paco Reyes | `src/data/sda/index.ts` | — |
| 2026-10-21 | B02 | Comparativo como pestaña de Sistema de Alertas; selección inicial Yucatán, Quintana Roo y Tabasco (máx. 5); posición "lugar N de 31, de menor a mayor" sin calificar; mediana calculada por el prototipo; no se mezclan trimestres | Paco Reyes | Paco Reyes | `src/data/sda/comparativo.ts` | — |
| 2026-10-21 | B03 | Pantalla "Costo financiero" + sección en detalle de crédito; tasa implícita anualizada incluida como estimación etiquetada; comisiones "Sin dato" (no cero); mes sin TIIE = sin dato (ya no se repite el último valor) | Paco Reyes | Paco Reyes | `src/data/costo.ts` | Nueva entrada en el menú |
| 2026-10-22 | B04 | Pantalla propia "Proyección · simulación"; supuestos variables: choque TIIE −200 a +200 pb (pasos de 25) y horizonte 12/24/36 meses o vencimiento; base fija en el último corte; supuestos fijos visibles; marca SIMULACIÓN en pantalla, pie, PDF y Excel | Paco Reyes | Paco Reyes | `src/data/proyeccion.ts` | Sin refinanciamiento ni coberturas |
| 2026-10-22 | C | Rama `feat/deuda-iteracion-C` creada desde `feat/deuda-iteracion-B`; sin PR a `main` | Paco Reyes | Paco Reyes | — | Orden de merge: A → B → C |
| 2026-10-22 | C01 | Catálogo de 13 municipios de Campeche sin cifras precargadas (a confirmar); obligatorios mínimos (acreedor, saldo inicial, saldo final); diferencia de conciliación > $1 pide explicación pero no bloquea; sección "Captura municipal" con rol simulado | Paco Reyes | Paco Reyes | `src/data/municipal/index.ts` | Flujo conceptual, no proceso aprobado |
| 2026-10-21 | GENERAL | Paquete de estrategia versionado en `docs/paquete_estrategia/`; handover de Víctor queda fuera del repo | Paco Reyes | Paco Reyes | Rama `feat/deuda-iteracion-A` | Checklist se actualiza con cada entrega |

## Guion para revisión interna (20–30 minutos)
1. Recordar valor operativo validado con Geovanni y lo no validado (cálculos).
2. Demo A: cortes, composición visual y exportable, ficha crédito, reporte institucional.
3. Demo B: 2–4 indicadores seleccionados explicando fuente, periodo, interpretación, límites.
4. Demo C: flujo municipal como hipótesis, definir si se investiga con SAFIN.
5. Cerrar decisiones: qué se valida con Julia/Geovanni, datos por solicitar, responsables, fecha y alcance aprobado.
