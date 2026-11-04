# IT07 · Circuito operativo DEMO end-to-end

**Rama:** `feat/operacion-mensual-it07` (desde `890a1f2`, IT06) · **Fecha:** 2026-11-04 · **Responsable:** Paco Reyes
**Objetivo:** demostrar que la operación mensual de un crédito se ejecuta de principio a fin dentro de la plataforma, sin hojas de cálculo, con datos **hipotéticos**.

> Todo lo de esta iteración es **SIMULACIÓN — DATOS HIPOTÉTICOS — NO OFICIAL**. Ningún contrato, tasa, solicitud ni resultado DEMO es información de SAFIN, de SHCP ni de Banxico. Las plantillas de fórmula son configuraciones de demostración, no condiciones contractuales.

---

## 1. Diagnóstico inicial

| Hallazgo | Detalle |
|---|---|
| Rama y commit de partida | `feat/operacion-mensual-it06` en `890a1f2`, sin cambios locales posteriores |
| Línea base | 36 archivos · 439 pruebas unitarias; 31 E2E; build correcto |
| Brecha principal | El expediente no alimentaba al motor: el motor solo ejecutaba la regla verificada de Banamex 120 (`verificada-en-archivo`, alcance hoja/fila) y bloqueaba todo lo demás |
| Motor reutilizable | `decimal.ts` (racionales BigInt), `dias.ts` (conteo sin `Date`), `calcularIntereses`, `compararIntereses`, `importeMXN`, snapshot canónico con huellas, repositorio de historial de IT04 parametrizable por `Almacen` |
| Faltantes | Capital (sin regla), calendario, catálogo de tasas propio, alta de créditos, continuidad del saldo |

## 2. Arquitectura

```
Expediente DEMO (versión contractual vN, inmutable)
  → reglaDeVersion()  ─ plantilla A/B, base 360/365, convención, redondeo final
  → resolverSobretasaDemo() ─ tramo vigente según política de vigencia
  → resolverTasaDemo()      ─ TIIE simulada de la fecha de referencia EXACTA
  → calendario (periodos) + planCapital() ─ lineal / bullet
  → cadenaSaldos()          ─ saldo inicial = monto dispuesto o aplicación simulada anterior
  → ContextoCalculo (naturaleza 'simulacion')
  → calcularIntereses()  [motor IT03, sin duplicar]
  → compararIntereses() / compararCapital()
  → construirSnapshot() esquema 3 → historial IT04 (clave propia, solo 'simulacion')
  → aplicación simulada (evento) → siguiente mensualidad
  → construirReporteDemo() → pantalla · PDF · Excel
```

**Un solo motor.** La extensión del motor es mínima: nueva naturaleza `simulacion`, unión `ReglaFinanciera = ReglaDocumental | ReglaSimulada`, `usable()` dependiente de la naturaleza, `reglaAplica()` con alcance por crédito DEMO, `compararCapital()` y `amortizacion.ts` (calendario y capital sobre el mismo `decimal.ts`). La canonización de la regla documental y el snapshot de esquema 2 quedaron **idénticos** (las huellas de Banamex 120 no cambian; lo verifican las pruebas de IT03–IT06).

| Archivo | Rol |
|---|---|
| `src/data/operacion/calculo/{tipos,motor,snapshot}.ts` | Extensión mínima del motor y snapshot esquema 3 |
| `src/data/operacion/calculo/amortizacion.ts` | Calendario (convención DEMO), capital lineal/bullet, aritmética de importes |
| `src/data/operacion/historial/repositorio.ts` | Parámetro `naturalezas`: cada historial rechaza versiones del otro universo |
| `src/data/simulacion/tipos.ts` | Modelo del dominio DEMO |
| `src/data/simulacion/contrato.ts` | Alta, validación, versionado con procedencia, resolución de condiciones |
| `src/data/simulacion/almacen.ts` | Almacén local validado (clave propia) e historial de simulación |
| `src/data/simulacion/operacion.ts` | Evaluación del periodo, continuidad, aplicación/reversión, impacto de cambios |
| `src/data/simulacion/reporte.ts` | Modelo único del reporte |
| `src/data/simulacion/escenario.ts` | Escenarios de referencia (solo datos de entrada) |
| `src/pages/simulacion/*` | Alta, expediente, operación mensual y reporte DEMO |
| `src/utils/excel.ts` · `construirLibroSimulacion` | Excel desde el modelo |
| `src/components/reportes/DocumentoImprimible.tsx` | Variante `simulacion` (sin encabezado institucional) |

## 3. Modelos de datos

| Concepto del encargo | Implementación |
|---|---|
| CreditoDemo | `CreditoDemo` (id `DEMO-…`, naturaleza `simulacion`) |
| ContratoDemo / VersionContratoDemo | `VersionContratoDemo` (`{id}#cN`, configuración + **procedencia** por elemento) y `BorradorDemo` (único registro reemplazable) |
| DisposicionDemo / CalendarioDemo / PeriodoContractualDemo | `DisposicionDemo` con `periodos: PeriodoDemo[]` (inicio, fin, pago, fecha de referencia de tasa) |
| ReglaInteresesDemo | `ReglaSimulada` (derivada de la versión: plantilla, base, convención, tipo de tasa, redondeo, alcance, fuente, fecha efectiva, estado `simulada-para-demostracion`) |
| ReglaAmortizacionDemo | `CondicionesDemo.esquema` + `planCapital()` |
| TasaReferenciaDemo | `TasaReferenciaDemo` (`TIIE28|fecha#vN`, fuente «Catálogo TIIE simulado — demostración.») |
| SolicitudBancariaDemo | `SolicitudBancariaDemo` (versionada, con motivo desde v2; documento solo metadatos) |
| CalculoMensualDemo / SnapshotRevisionDemo | `SnapshotComparativo` esquema 3 con `BloqueSimulacion` |
| AplicacionSimuladaDemo | `EventoAplicacion` (`aplicacion` / `reversion`, solo se agregan) |
| ReporteDemo | `ModeloReporteDemo` |

**Persistencia:** `localStorage` en dos claves exclusivas: `deuda-proto:simulacion:v1` (formato `simulacion-operativa-demo`, esquema 1) y `deuda-proto:simulacion-historial:v1` (repositorio de IT04, solo naturaleza `simulacion`). No hubo migración de datos existentes: las claves de IT04 no cambian. Validación campo a campo al leer y al escribir; registros dañados conservados y reportados; IDs reservados; crédito en solo lectura si tiene registros dañados (global si no son atribuibles); detección de cambios entre lectura y escritura (otra pestaña). **localStorage no ofrece persistencia institucional, multiusuario, seguridad criptográfica ni transacciones.**

## 4. Separación de universos

| Universo | Fuente | Puede calcular | Historial | Reportes |
|---|---|---|---|---|
| Documental (Banamex 120) | Excel identificado | Solo con regla `verificada-en-archivo` en su hoja/fila | `historial-tecnico:v1` | Reporte técnico IT05 |
| Operación legacy (seed) | Datos de demostración | No (sigue bloqueado) | `historial-tecnico:v1` | Reporte técnico IT05 |
| **Simulación configurable** | Expediente DEMO | Solo con `ReglaSimulada` de **ese** crédito DEMO | `simulacion-historial:v1` | Reporte de simulación DEMO |
| Institucional | No disponible | — | — | — |

Garantías probadas: la regla DEMO no se ejecuta en contexto de operación ni de otro crédito (U33); el historial técnico rechaza snapshots de simulación y viceversa (U33); una solicitud de otro crédito DEMO no se compara (U33); los créditos DEMO no aparecen en el reporte técnico IT05 ni en los totales del explorador (E2E-26); `seed.ts`, `IDENTIDADES_DOCUMENTALES` y la regla Banamex 120 sin cambios.

## 5. Journey del usuario

Créditos → **Nuevo crédito DEMO** → expediente (**Configurar condiciones**: regla, sobretasa, disposición, **Generar calendario DEMO**, **Confirmar contrato DEMO v1**) → **Tasas de referencia** → **Operación mensual** (1 Contexto · 2 Condiciones aplicables · 3 **Registrar solicitud bancaria** · 4–5 **Calcular intereses y capital** con comparación · 6–7 observaciones y **Guardar versión técnica** · 8 **Aplicar al escenario DEMO** → **Siguiente mensualidad**) → **Ver consolidado** → Excel / PDF.

Rutas (HashRouter, recargables): `/deuda/demo/nuevo`, `/deuda/demo/:id`, `/deuda/demo/:id/operacion-mensual?disposicion=&mes=`, `/deuda/demo/:id/reporte?desde=&hasta=`. Los créditos DEMO aparecen en «Bancos, créditos y disposiciones» en una sección propia con marca **DEMO**.

## 6–7. Reglas financieras y plantillas soportadas

| Plantilla | Ecuación | Unidades | Redondeo | Prueba |
|---|---|---|---|---|
| A · interés simple ACT/360 | `ROUND(Saldo × (Tasa anual / 100) × Días / 360, 2)` | MXN; tasa % anual; días naturales | Una vez al final, mitad lejos de cero | U17–U19 |
| B · interés simple ACT/365 | `ROUND(Saldo × (Tasa anual / 100) × Días / 365, 2)` | ídem | ídem | U05 (78,986.30) |

- **Tasa variable:** TIIE simulada (% anual) + sobretasa (puntos porcentuales): 7.00 % + 0.75 pp = 7.75 % (U07).
- **Tasa fija:** tasa contractual DEMO; no se consulta TIIE (U08: 87,833.33).
- **Convención de días:** «inicio y fin incluidos» (`fin − inicio + 1`; 26 ene – 25 feb = 31) o «sin incluir el inicio». No se generaliza a contratos reales.
- Sin `eval`, `Function` ni expresiones libres: las plantillas son enumeraciones y la ecuación vive en el motor. Sin float en importes: racionales exactos y texto decimal.
- Casos extremos probados: monto 0/negativo/3 decimales, fechas inexistentes, TIIE de fecha vecina no usada, periodo que cruza cambio de sobretasa, capital mayor al saldo, residuo de centavos.

## 8. Calendarios

Convención DEMO documentada (`amortizacion.ts`): el primer periodo inicia en la fecha de inicio del calendario; cada periodo termina en la primera fecha con el **día de corte** (1–28) posterior a su inicio; el siguiente inicia al día natural siguiente; pago = fin del periodo; fecha de referencia de la tasa = día natural anterior al inicio, **ajustable por periodo**. Sin ajuste por días inhábiles (no hay regla configurada). Amortización: **lineal** (cuota truncada a centavos, residuo en el último periodo: 1,000,000 / 3 → 333,333.33 ×2 + 333,333.34) y **bullet**. Otros esquemas no existen en el código.

## 9. Catálogo TIIE DEMO

Catálogo local compartido por los créditos DEMO del navegador. Fuente fija «Catálogo TIIE simulado — demostración.». Corregir un valor crea una versión con motivo (la anterior se conserva). Resolución por **fecha de referencia exacta**; si no existe: «No existe una TIIE simulada configurada para la fecha de referencia del periodo.» y el periodo se bloquea con la acción «Configurar TIIE». No se usa la del mes anterior, la última disponible, la actual ni un promedio. El expediente muestra qué fechas pide el calendario y cuáles faltan.

## 10. Versionado contractual

Borrador editable → «Confirmar contrato DEMO v1» → cualquier cambio posterior («Modificar condiciones») exige motivo y crea vN. Cada elemento guarda su **procedencia** (versión en que se registró): regla, amortización, cada disposición/calendario y cada tramo de sobretasa. El snapshot mensual guarda la versión contractual aplicada y la procedencia; por eso agregar la sobretasa 0.90 desde mayo (v2) **no** cambia febrero–abril: se recalculan idénticos (misma huella, `versionContrato` 1) y sus revisiones no quedan desactualizadas (U25, E2E-22/23). Antes de registrar una versión, el editor muestra los **periodos que requieren recálculo** y si tienen revisiones o aplicaciones.

**Política de vigencia** cuando un periodo cruza un cambio de sobretasa (configurable): bloquear (por omisión), vigente al inicio o vigente al fin del periodo. No se prorratea (sin regla definida).

## 11. Solicitudes bancarias

Captura por periodo y disposición: fechas, intereses, capital, saldo y fechas informados (opcionales), referencia, documento PDF local (**solo metadatos**: «Referencia documental local. El archivo original no está almacenado.»), observaciones. Estados: no capturada, incompleta, capturada. Modificarla crea otra versión con motivo. **Una solicitud nunca equivale a un pago** (U27): no reduce el saldo.

## 12–13. Cálculos y comparativos

Salidas por periodo: días, tasa aplicada, intereses, capital previsto, saldo proyectado, regla y fuentes, estado y bloqueos (cada uno con qué falta, por qué importa y dónde se corrige). El capital del Estado sale **solo** del esquema DEMO, nunca de la solicitud. Comparación Estado − Banco al centavo para intereses y capital, sin tolerancias; lecturas: sin diferencia aritmética, positiva, negativa, pendiente, no comparable, incompatible. «Una diferencia cero no implica autorización ni pago.»

## 14–15. Aplicación simulada y continuidad

| Concepto | Dónde vive |
|---|---|
| A. Capital previsto | Calendario DEMO (`planCapital`) |
| B. Capital solicitado | Solicitud bancaria simulada |
| C. Capital aplicado | Evento `aplicacion` (origen: previsto o banco, elegido explícitamente) |
| D. Saldo proyectado | Saldo inicial − capital previsto («bajo el supuesto de aplicar la amortización prevista») |
| E. Saldo del escenario | Saldo posterior de la última aplicación vigente |

Reglas: aplicar exige cálculo vigente y **versión técnica guardada** (la aplicación la referencia); una sola aplicación por periodo; en orden; nunca más que el saldo ni saldo negativo (U15/U16). Sin aplicación del mes anterior, el siguiente se bloquea: «No es posible calcular marzo 2026: falta aplicar la amortización simulada de febrero 2026…». **Corrección histórica:** si una nueva versión contractual cambia el saldo o el capital de un periodo ya aplicado, ese y los posteriores quedan como «Proyección desactualizada»; la reconstrucción es controlada: se revierte desde la aplicación más reciente, con motivo, como evento (nada se borra) (U35).

## 16. Historial

Repositorio de IT04 reutilizado (no se copió): v1, v2 con motivo, idempotencia, observaciones y evidencias como eventos, comparación de versiones (ahora describe también los campos de simulación), integridad fail-closed. Snapshot esquema 3: naturaleza, crédito, disposición, periodo, versión contractual y procedencia, regla de intereses y de amortización, TIIE (id y versión), sobretasa, saldo inicial y su origen, días, intereses, capital previsto, importes bancarios, diferencias, saldo proyectado, limitaciones de simulación y huellas.

## 17. Reportes

Ruta `/deuda/demo/:id/reporte` con rango de meses (por omisión, del primer periodo al último con actividad):
- **A. Reporte mensual por disposición** (regla, contrato, tasa, saldo, intereses y capital Estado/banco, diferencias, estado de revisión).
- **B. Consolidado de periodos** (saldo inicial, capital previsto y aplicado, intereses, diferencias, saldo posterior, tasas). Intereses y capital se suman (flujos); **los saldos no se suman entre meses**. Diferencia sobre la misma población que Estado y Banco comparables (lección IT05-AUD-01).
- **C. Resumen de excepciones**: meses sin tasa, solicitudes faltantes, periodos sin revisión, diferencias, historial desactualizado, reglas incompletas, proyección desactualizada.
- Cobertura completa/parcial; los faltantes no se sustituyen por cero.
- PDF (impresión) y Excel desde el **mismo modelo**, sin encabezado institucional y con «SIMULACIÓN — DATOS HIPOTÉTICOS — NO OFICIAL» en cada documento/hoja.

## 18. Pruebas (resultados reales)

| Suite | Resultado |
|---|---|
| `npx vitest run` | 37 archivos · **463 aprobadas** (439 → 463: 23 de IT07 en `simulacion.test.ts` + 1 de navegación) |
| `npm run build` | Correcto |
| `npm run test:e2e` | **43 aprobadas** (31 de IT06 + 12 de IT07) |

**Unitarias (U01–U35)** en `src/data/simulacion/simulacion.test.ts`: alta y validaciones (U01–U03), regla versionada (U04/U24), días y base 360/365 (U05/U06), tasa variable y fija (U07/U08), TIIE faltante (U09), sobretasa sin vigencia y cruce con las tres políticas (U10), lineal, bullet y último centavo (U11–U13), saldo proyectado y consolidado (U14/U20), saldo insuficiente y doble aplicación (U15/U16), febrero/marzo/abril (U17–U19), diferencias +/−/0 (U21–U23), cambio de sobretasa y regla anterior preservada (U25/U26), solicitud sin pago (U27), historial e idempotencia (U28/U29), datos inválidos (U30), persistencia (U31), corrupción (U32), aislamiento (U33), Excel (U34), recálculo de periodos posteriores (U35), dos disposiciones y segundo crédito (CA07-34/35).

**E2E** (`e2e/demo-circuito.spec.ts`, `e2e/demo-casos.spec.ts`, `e2e/accesibilidad.spec.ts`):

| ID | Escenario | Estado |
|---|---|---|
| E2E-31 (cubre E2E-01 a E2E-20 y E2E-30) | Navegador limpio → alta por formulario → condiciones → disposición → calendario → TIIE → febrero, marzo (+0.44, observación) y abril (−0.33) → consolidado → Excel → PDF → recarga | Aprobada |
| E2E-21 | Solicitud modificada → v2 con motivo; v1 conservada; sin doble aplicación | Aprobada |
| E2E-22/23 | Sobretasa 0.90 desde mayo (v2); impacto previo; feb–abr intactos; mayo bloqueado con política por omisión | Aprobada |
| E2E-24/25 | Segundo crédito con dos disposiciones; independencia del primero | Aprobada |
| E2E-26 | Banamex 120 sigue en 482,095.74; DEMO fuera del reporte técnico y de los totales del explorador | Aprobada |
| E2E-27 | Sin TIIE: mensaje exacto y acción «Configurar TIIE»; sin aplicación previa: bloqueo de saldo | Aprobada |
| E2E-28 | Sin calendario: no se confirma el contrato; la operación lo explica | Aprobada |
| E2E-29/30 | Almacén dañado: solo lectura sin sobrescribir; recarga conserva datos | Aprobada |
| A11Y-03 | axe WCAG 2.0/2.1/2.2 A/AA en alta, operación, expediente y reporte DEMO: 0 graves/críticas | Aprobada (tras corregir 3 defectos detectados: listas de definición mal anidadas y tablas desplazables sin foco) |
| RESP-DEMO | 360, 768 y 1440 px sin desbordamiento horizontal | Aprobada |

**Fixtures financieros reproducidos por el motor** (DEMO-CRED-001):

| Mes | Periodo | Días | Saldo inicial | Tasa | Interés Estado | Banco | Dif. | Capital | Saldo posterior |
|---|---|---|---|---|---|---|---|---|---|
| Feb 2026 | 26 ene – 25 feb | 31 | 12,000,000.00 | 7.00 + 0.75 = 7.75 % | 80,083.33 | 80,083.33 | 0.00 | 1,000,000.00 | 11,000,000.00 |
| Mar 2026 | 26 feb – 25 mar | 28 | 11,000,000.00 | 6.80 + 0.75 = 7.55 % | 64,594.44 | 64,594.00 | +0.44 | 1,000,000.00 | 10,000,000.00 |
| Abr 2026 | 26 mar – 25 abr | 31 | 10,000,000.00 | 6.60 + 0.75 = 7.35 % | 63,291.67 | 63,292.00 | −0.33 | 1,000,000.00 | 9,000,000.00 |
| **Consolidado** | | | | | **207,969.44** | **207,969.33** | **+0.11** | **3,000,000.00** | **9,000,000.00** |

Los valores esperados están solo en las pruebas; la interfaz no contiene ninguna cifra del escenario.

## 19. Regresión IT01–IT06

Sin cambios en Banamex 120: Primera 482,095.74 (banco 482,093.96, +1.78), Segunda 7,715.97 (0.00), consolidado 489,811.71 / 489,809.93 / +1.78, capital banco 434,750.78; historial documental, evidencias, IDs, reporte técnico, PDF, Excel, responsive, accesibilidad, navegación y bx-120 original: los 31 E2E de IT06 y las 439 unitarias previas pasan. `seed.ts` no se modificó.

## 20. Limitaciones

- Datos hipotéticos; plantillas de demostración; no son contratos ni reglas institucionales.
- Solo intereses simples ACT/360 y ACT/365, amortización lineal y bullet, periodicidad mensual, MXN.
- Sin días inhábiles, sin prorrateo de sobretasa dentro del periodo, sin intereses moratorios, comisiones ni prepagos.
- Documentos: solo metadatos (no se almacenan archivos; sin OCR ni extracción).
- Persistencia local de un navegador: sin backend, multiusuario, respaldo, autenticación ni auditoría con identidad.
- Revisión con lector de pantalla pendiente (como en IT06); Excel verificado con ExcelJS, no abierto en Microsoft Excel.

## 21. Backlog

**Pendientes del DEMO**

| ID | Prioridad | Descripción |
|---|---|---|
| IT07-P2-01 | P2 | Reglas adicionales con fórmula probada (moratorios, comisiones, francés) solo si se definen |
| IT07-P2-02 | P2 | Prorrateo de sobretasa dentro del periodo (requiere regla definida) |
| IT07-P2-03 | P2 | Calendarios irregulares/días inhábiles configurables (requiere calendario de inhábiles explícito) |
| IT07-P3-01 | P3 | Exportar/importar un escenario DEMO (respaldo local) y recuperación asistida de registros dañados |
| IT07-P3-02 | P3 | Aviso de concurrencia entre pestañas más visible (hoy: no se escribe y se informa) |

**Pendientes del producto real (sin cambios; ninguno se cierra por esta simulación):** contratos reales, tasas oficiales, calendarios contractuales, amortizaciones verificadas, correspondencias con SIACAM, registro contable, identidad de funcionarios, permisos, validaciones y aprobaciones, persistencia institucional, auditoría y reportes oficiales (IT05-P1-01..03, P1-01..P1-08, P1-10, IT06-P1-01).

## 22. Guía de demostración (sin asistencia del desarrollador)

**Preparación:** `npm install` y `npm run dev`; abrir `http://localhost:5173/`. Para partir de cero, usar una ventana privada (o borrar los datos del sitio).

1. Menú **Bancos, créditos y disposiciones** → al final, sección **Créditos DEMO · simulación operativa** → **Nuevo crédito DEMO**.
2. Llenar: Identificador `DEMO-CRED-001`; Nombre «Crédito DEMO 001 — Financiamiento hipotético de tasa variable»; Acreedor «Banco Ejemplo»; Contratación 15/01/2026; Vencimiento 25/01/2027; Monto 12000000.00; Primera disposición 26/01/2026; Tasa variable; 1 disposición → **Crear crédito DEMO**.
3. En **Configurar condiciones**: dejar Plantilla A, «inicio y fin incluidos», capital lineal. En sobretasas: 0.75, vigente desde 15/01/2026, motivo «Contrato DEMO» → **Agregar sobretasa**.
4. Disposición: fecha 26/01/2026, monto 12000000.00, día de corte 25, 12 amortizaciones → **Agregar disposición** → **Generar calendario DEMO**. En el periodo 1, cambiar la fecha de referencia de la tasa a 23/01/2026.
5. Verificar «Configuración completa» → **Confirmar contrato DEMO v1**.
6. En **Tasas de referencia · TIIE simuladas** registrar: 23/01/2026 → 7.00; 25/02/2026 → 6.80; 25/03/2026 → 6.60.
7. **Operación mensual** (febrero 2026). En **3. Solicitud bancaria simulada**: intereses 80083.33, capital 1000000.00 → **Registrar solicitud bancaria**.
8. **Calcular intereses y capital** → 80,083.33; diferencias 0.00 / 0.00. **Guardar versión técnica**. **Aplicar al escenario DEMO** → **Siguiente mensualidad (marzo 2026)**.
9. Marzo: saldo 11,000,000.00 (aplicación simulada). Solicitud 64594.00 / 1000000.00 → calcular → 64,594.44, diferencia **+ $0.44** → guardar → (opcional) **Ver detalle de v1** y registrar una observación → aplicar → siguiente.
10. Abril: saldo 10,000,000.00. Solicitud 63292.00 / 1000000.00 → 63,291.67, diferencia **− $0.33** → guardar → aplicar.
11. **Ver consolidado**: 207,969.44 · 207,969.33 · + $0.11 · capital 3,000,000.00 · saldo 9,000,000.00. **Descargar Excel** e **Imprimir / guardar PDF**.
12. Recargar el navegador: todo se conserva.

**Atajo «Rellenar con datos demo»:** en el alta, en «Configurar condiciones» y en «Tasas de referencia» hay un botón que rellena el formulario con los datos hipotéticos del escenario (pasos 2 a 6); no guarda nada: hay que revisar y pulsar «Crear crédito DEMO», «Confirmar contrato DEMO v1» y «Registrar TIIE simulada» (una vez por fecha). Si el crédito no tiene los datos del escenario, las condiciones se derivan de sus propios datos (sobretasa 0.75 pp desde la contratación, montos iguales, corte día 25, hasta 12 periodos dentro del vencimiento) y las TIIE sin valor de escenario se sugieren en 7.00 % ficticio.

**Variantes:** «Nuevo crédito DEMO» → **Cargar escenario DEMO-CRED-001** (solo carga contrato, calendario y TIIE; se opera desde el paso 7) o **DEMO-CRED-002** (dos disposiciones). Cambio de sobretasa: en el expediente, **Modificar condiciones** → sobretasa 0.90 desde 01/05/2026 → revisar «Periodos que requieren recálculo» → motivo → **Registrar versión contractual v2**; mayo queda bloqueado hasta definir la política de vigencia.

## Restricciones respetadas

Sin push, merge ni PR. Sin backend. Sin cambios en `seed.ts`, identidades documentales ni la regla Banamex 120. Ningún dato DEMO en historiales o reportes documentales/institucionales. Sin autorizaciones, firmas, SIACAM ni credenciales. Sin `eval`/`Function`. Dato faltante ≠ cero. Solicitud ≠ pago.
