# IT07-C · Correctivo de integridad de reportes y consolidaciones DEMO

**Rama:** `feat/operacion-mensual-it07` · **Base:** `6dc2dc4` (IT07) · **Fecha:** 2026-11-05 · **Responsable:** Paco Reyes
**Alcance:** correctivo focalizado del hallazgo P1 IT07-AUD-01. No es una iteración funcional: no cambian las fórmulas, el motor ni los resultados documentales.

## A. Diagnóstico

| Punto | Detalle |
|---|---|
| Estado inicial | Rama `feat/operacion-mensual-it07` en `6dc2dc4`, sin cambios locales |
| Defecto (P1) | Las revisiones desactualizadas seguían sumando en los totales vigentes, contaban como «revisadas» en la cobertura y permitían «Reporte completo» |
| Reproducción | Prueba negativa sobre el escenario de 3 meses + corrección retroactiva del monto: el reporte mostraba cobertura 3/3 «completa», 207,969.44 / 207,969.33 / +0.11 y saldo 9,000,000.00; febrero salía «desactualizada» y **marzo/abril «revisada»** |
| Causa 1 | `construirReporteDemo` marcaba la fila pero sumaba igualmente sus importes; la cobertura contaba desactualizadas como revisadas |
| Causa 2 | La obsolescencia solo se evaluaba si el cálculo actual era posible; con el cálculo bloqueado (cadena de saldos invalidada) la revisión se trataba como vigente |
| Causa 3 (hallada al probar N04) | La procedencia contractual se registraba por disposición completa: cambiar la fecha de referencia de marzo marcaba también a febrero como desactualizado (falso positivo) |
| Defecto UX hallado en E2E | Los avisos «Aplicación revertida» se perdían al refrescar el bloque de continuidad |

Archivos modificados: `src/data/simulacion/reporte.ts` (reescrito), `src/data/simulacion/operacion.ts` (procedencia por periodo), `src/data/simulacion/contrato.ts` (la política de vigencia deja de formar parte de la clave de la regla), `src/data/simulacion/almacen.ts` (integridad de la cadena al escribir eventos), `src/pages/simulacion/ReporteDemo.tsx`, `src/pages/simulacion/OperacionDemo.tsx`, `src/utils/excel.ts`, pruebas y esta documentación. Sin cambios en el motor (`calculo/*`), el historial (`historial/*`), `seed.ts` ni los datos documentales.

## B. Política de elegibilidad

Función pura `evaluarElegibilidadRevisionDemo()` (`reporte.ts`), usada por el único constructor del modelo; pantalla, PDF y Excel consumen ese modelo.

| Estado | Cuándo | Elegible |
|---|---|---|
| `vigente-elegible` | Versión válida, historial íntegro, mismo crédito/disposición/periodo, escenario actual sin bloqueos, el motor recalcula y el snapshot recalculado es **idéntico** (huella y contenido canónico) al guardado | Sí |
| `sin-revision` | No hay versión técnica | No |
| `desactualizada` | Hay versión, pero el snapshot recalculado difiere (insumos, regla, tasa o su versión, sobretasa, saldo o su origen, capital previsto, solicitud) | No |
| `calculo-actual-bloqueado` | Hay versión, pero hoy no se puede recalcular (falta TIIE, cadena de saldos invalidada, sobretasa por definir…) | No (fail-closed) |
| `no-verificable` | No se puede evaluar el escenario (sin contrato, disposición o periodo; contexto distinto) | No |
| `historial-incompleto` | El repositorio bloquea el caso por registros dañados | No |

- **Selección de versiones:** una por caso, la última verificable; v1 y v2 nunca se suman juntas.
- **Comparable en intereses/capital:** subconjunto de las elegibles con comparación disponible en la revisión.
- **Equivalencia efectiva (Caso C de tasas):** la comparación incluye la **versión** de la TIIE usada. Si una tasa se corrige y luego vuelve a su valor original, la revisión sigue desactualizada hasta recalcular y guardar: la procedencia de la tasa se considera relevante. Al recalcular, el importe es el mismo y la nueva versión registra la tasa vigente.
- **Procedencia por periodo:** cada periodo toma como procedencia la versión contractual más antigua desde la que no cambiaron sus fechas, su fecha de referencia ni los datos de su disposición que lo afectan (fecha, monto, número de periodos). Un cambio futuro o de otro periodo no invalida a los demás. La política de vigencia de sobretasas dejó de formar parte de la clave de la regla: su efecto se detecta en el valor de la sobretasa del periodo.

## C. Consolidación

| Concepto | Base |
|---|---|
| Intereses Estado | Filas elegibles |
| Intereses Estado comparables / Banco / Diferencia | Mismo subconjunto elegible con comparación de intereses |
| Capital previsto | Filas elegibles |
| Capital banco / diferencia de capital | Subconjunto elegible con comparación de capital |
| Capital aplicado | Solo aplicaciones vigentes **y** coherentes con la cadena de saldos (las anteriores al primer periodo desactualizado) |
| Saldo final | Por disposición, del último periodo del rango si es elegible; si no, **No disponible** y aparte «último saldo histórico registrado: $X — escenario desactualizado» |

- Los importes no elegibles quedan en `historico` (consultables) y valen `null` en los vigentes: nunca cero.
- Los saldos no se suman entre meses.
- **Cobertura:** históricas, vigentes, comparables (intereses y capital) y excluidas. Completa solo si todas las filas del rango son elegibles y la cadena no está desactualizada en el rango.
- **Estado del reporte:** vigente completo · parcial · con revisiones desactualizadas · historial incompleto · solo diagnóstico.
- **Exportabilidad:** `completa`; `parcial` (botón «Exportar reporte parcial (Excel)», archivo `…-PARCIAL.xlsx`, título «CONSOLIDADO PARCIAL», hoja «Exclusiones»); `diagnostico` (Excel e impresión deshabilitados con explicación; el constructor del Excel lo rechaza). El documento en pantalla lleva el estado en título, encabezado y advertencias, así que una impresión desde el navegador tampoco aparenta completitud.
- **Integridad de la cadena al escribir (`almacen.ts`):** una aplicación vigente por periodo, en orden, y solo se revierte la más reciente (antes solo lo impedía la interfaz).

## D. Casos negativos (pruebas `src/data/simulacion/reporte.test.ts`)

| Caso | Resultado probado |
|---|---|
| N01/N02/N17/N19 · monto retroactivo | feb desactualizada, mar/abr cálculo bloqueado; históricas 3, vigentes 0; solo diagnóstico; totales `null`; último saldo histórico 9,000,000.00 visible aparte |
| N03 · solo lectura | Almacén e historial idénticos antes/después de construir el reporte |
| N04 / Caso B · cálculo bloqueado | Marzo con fecha de referencia sin TIIE → no elegible; febrero y abril siguen vigentes (sin falso positivo) |
| N05/N06 / Caso C · TIIE | Corregir la tasa del 25/02 invalida solo marzo; volver a 6.80 la deja desactualizada; recalcular y guardar recupera 207,969.44 |
| N07 · sobretasa futura | Feb–abr vigentes; reporte completo |
| N08 · sobretasa retroactiva desde 26/02 | Marzo y abril desactualizados; febrero vigente |
| N09 · lineal → bullet | Feb desactualizada; mar/abr bloqueados; capital aplicado vigente `null` |
| N10 · calendario (corte 24) | Periodos afectados no elegibles |
| N11 · reversión de abril | Capital aplicado 2,000,000.00; saldo final 9,000,000.00 **proyectado**, no «escenario» |
| N12 · duplicado | Rechazado por la interfaz y por el almacén; capital aplicado no se duplica |
| N13 · historial dañado | Marzo «historial incompleto», excluido |
| N14 · v1/v2 | Tras cambiar la solicitud, v1 desactualizada; al guardar v2 solo suma v2 (Banco 207,969.77, diferencia −0.33) |
| N15/N16 · comparativos parciales | Sin intereses del banco: solo Estado general; sin capital del banco: sin diferencia ficticia |
| N18 · dos disposiciones | D2 desactualizada, D1 vigente: consolidado parcial con exclusiones listadas |
| N20 · exportación | Diagnóstico rechaza el Excel; parcial con «CONSOLIDADO PARCIAL», sin marzo (143,375.00) |
| Reconstrucción | Completo → solo diagnóstico → 3 reversiones → recálculo, v2 y nuevas aplicaciones → completo; contrato v1/v2, 6 revisiones y 9 eventos conservados; cifras nuevas del motor (sin fijarlas en la prueba) |

## E. Regresión

- **DEMO-CRED-001 normal:** 80,083.33 / 64,594.44 / 63,291.67; consolidado 207,969.44 / 207,969.33 / +0.11; capital previsto y aplicado 3,000,000.00; saldo 9,000,000.00 (unitarias y E2E-31).
- **Banamex 120:** 482,095.74 / 482,093.96 / +1.78; 7,715.97 / 0.00; consolidado 489,811.71 / 489,809.93 / +1.78 (E2E-05/06/07/16/20 y unitarias de IT03–IT05, sin cambios).
- Historial, exportaciones, navegación, accesibilidad y responsive: suites de IT06–IT07.

E2E nuevas (`e2e/demo-correctivo.spec.ts`): C01 (reporte inicial completo, dentro de cada escenario), C02/C03/C04, C05/C06/C07, C08, C09; C10 = E2E-31 (circuito original, ahora también verifica «Revisiones vigentes»).

## F. Resultados ejecutados (2026-11-05)

| Verificación | Resultado real |
|---|---|
| Vitest | 38 archivos · **480 aprobadas**, 0 fallidas (463 → 480: 17 nuevas de IT07-C) |
| TypeScript (`tsc -b`) | Sin errores |
| Build | Correcto |
| Playwright | 47 pruebas descubiertas. **4 corridas completas: 2 con 47/47 y 2 con 46/47.** La falla, en ambos casos, fue **E2E-02** (navegación de IT01, timeout de un clic); aislada pasa 3/3 y repetida 8 veces en paralelo pasa 8/8; también pasa sobre el código base. Se clasifica como intermitencia de tiempo bajo carga, no como regresión del correctivo (pendiente IT07C-P2-01) |
| Lector de pantalla | No ejecutado (pendiente desde IT06) |

## G. Backlog

| ID | Prioridad | Estado |
|---|---|---|
| IT07-AUD-01 | P1 | **Cerrado** |
| IT07C-P2-01 | P2 | Estabilizar E2E-02 bajo carga (esperas explícitas o menos workers) |
| IT07C-P3-01 | P3 | Botón «Recalcular» masivo asistido para periodos desactualizados (hoy: periodo por periodo, deliberadamente) |
| IT07-P2-01..03, IT07-P3-01/02 | — | Sin cambios |

Dependencias institucionales sin cambios (contratos reales, tasas oficiales, SIACAM, contabilidad, permisos, aprobaciones, persistencia y auditoría institucionales): ninguna se cierra con este correctivo.

Restricciones respetadas: sin push, merge ni PR; sin borrar snapshots ni eventos; sin cambios en fórmulas, contratos DEMO de prueba ni fixtures esperados; universos DEMO y documental separados.
