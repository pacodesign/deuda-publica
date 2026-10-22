# Entrega A03 · Expediente del crédito, historial de tasas y fichas técnicas

| Campo | Valor |
|---|---|
| Iteración | A — Núcleo operativo validado |
| Prompt | `docs/paquete_estrategia/prompt_A03_expediente_y_tasas.md` |
| Fecha | 21 de octubre de 2026 |
| Rama | `feat/deuda-iteracion-A` |
| PR | https://github.com/pacodesign/deuda-publica/pull/1 |
| Commits | `e6b4374` … `061e0d5` |
| Estado | **Implementado en rama** — QA técnico automatizado OK. Falta revisión interna y validación con Geovanni. **No validado por SAFIN.** |

> Todas las cifras son **DEMOSTRACIÓN · datos no oficiales**. Los cambios de sobretasa del prototipo son **ilustrativos** y así se marcan en pantalla.

---

## 1. Problema que atiende

En la validación del 13 de octubre, Geovanni pidió fichas contractuales, periodos históricos de sobretasa, fichas técnicas y soporte para disposiciones múltiples (el caso de BBVA). El detalle de crédito solo mostraba 8 campos, una sobretasa fija y siempre el corte actual.

## 2. Situación antes del cambio (auditoría)

- El detalle de crédito mostraba acreedor, SRPU, monto, tipo, fechas, tasa de referencia y una sobretasa fija.
- Saldo, estatus y evolución usaban siempre agosto 2026, sin importar el periodo elegido.
- No había historial de tasas, fuente de pago, cuenta, documentos ni fichas técnicas.
- Los intereses se calculaban con TIIE mensual + una sobretasa fija para todo el horizonte.
- Revisión de los Excel reales (solo nombres de hoja, sin importes):
  - `Crédito BBVA.xlsm`: 9 disposiciones (Primera a Novena); el prototipo tenía 3.
  - `Crédito Santander.xlsm`: 9 disposiciones; el prototipo tenía 2.
  - `Crédito BX.xlsm`: BX 537 con 3, BX 254 con 1 ("Única"), BX 120 con 2. El prototipo tenía 2, 2 y 1.

## 3. Qué se añadió

### Detalle de crédito
- **Usa el periodo compartido** de A01: al elegir un corte histórico, saldo, estatus, tasa y evolución corresponden a esa fecha.
- **Indicadores al corte:** saldo insoluto, tasa integrada vigente (TIIE + sobretasa), sobretasa vigente con fecha de inicio, y vencimiento.
- **Expediente** con 16 campos. Los que no tienen fuente aparecen como **"Pendiente de captura"**, sin inventar datos:
  - Con dato: acreedor, banco, clave RPU (marcada como simulada), tipo de financiamiento, monto contratado, fechas de contratación, primera disposición y vencimiento, número de disposiciones, periodicidad de amortización (marcada como supuesto del prototipo), tasa de referencia, sobretasa pactada, estatus al corte.
  - Pendientes: fuente de pago, porcentaje afectado, cuenta de pago (restringida).
- **Historial de sobretasa:** cada versión con "vigente desde / hasta", origen del cambio y etiquetas "Ilustrativo" y "Vigente al corte".
- **Tasa integrada por mes:** gráfica escalonada de tasa integrada y TIIE hasta el corte. Los bonos cupón cero muestran que no aplica.
- **Disposiciones:** se cruzan con las hojas del archivo fuente.
  - BBVA muestra las 9: 3 con datos de ejemplo y 6 "Sin importes cargados".
  - Las disposiciones de ejemplo que no existen en el archivo se marcan "Solo en datos de ejemplo · revisar".
  - El saldo y el último pago corresponden al corte elegido.
- **Documentos contractuales:** contrato, convenios modificatorios, decreto de autorización, constancia RPU, tabla de amortización y fideicomiso. Todos como **"Documento pendiente"**, sin ligas.

### Historial de tasas en el cálculo
- Cada crédito tiene un historial de sobretasa con vigencias, según el modelo del diccionario de Víctor (`valido_desde` / `valido_hasta`).
- El interés de cada pago usa **la sobretasa vigente en su mes**; un corte histórico nunca muestra la sobretasa actual.
- Se agregaron **dos cambios ilustrativos** para que la función se vea en la demo:

| Crédito | Desde | Antes | Después | Origen (ilustrativo) |
|---|---|---|---|---|
| Banamex BX 537 | 1 jul 2025 | 0.55 % | 0.70 % | Ajuste por cambio de calificación crediticia |
| Santander 800 | 1 nov 2024 | 0.40 % | 0.32 % | Convenio modificatorio |

### Fichas técnicas
- Siete fichas: saldo insoluto, amortizaciones del periodo, intereses del periodo, créditos activos, tasa integrada, participación y variación vs diciembre.
- Cada una con definición, fórmula, tipo, unidad, periodicidad, regla al elegir un periodo, fuente, notas, referencia y estado **"Propuesta · pendiente de validación SAFIN"**.
- Se abren desde el ícono **ⓘ** en Inicio, Composición y el detalle de crédito, y en la página **"Fichas técnicas"** del menú.
- La ficha de intereses aclara que el prototipo aproxima con tasa / 12 en lugar de días / 360.

### Explorador de deuda
- La columna "Tasa" pasa a "Tasa vigente" y usa la sobretasa vigente al último corte.

## 4. Cambio de cifras

Los cambios de sobretasa ilustrativos modifican los intereses de BX 537 y Santander 800 a partir del mes del cambio. Los saldos **no** cambian.

| Indicador | Antes | Después | Diferencia |
|---|---|---|---|
| Intereses 2026 (enero–agosto) | $49,667,283.00 | $49,639,254.20 | −$28,028.80 |
| Intereses Q3 2026 (julio–agosto) | $10,760,868.19 | $10,752,263.03 | −$8,605.16 |

## 5. Archivos

| Archivo | Cambio |
|---|---|
| `src/data/tasas.ts` | **Nuevo.** TIIE mensual, historial de sobretasa, tasa vigente a un corte y serie mensual. |
| `src/data/expediente.ts` | **Nuevo.** Expediente, disposiciones registradas en los archivos fuente y tipos de documento. |
| `src/data/fichasTecnicas.ts` | **Nuevo.** Siete fichas técnicas. |
| `src/data/expediente.test.ts` | **Nuevo.** 9 pruebas. |
| `src/components/ui/FichaTecnica.tsx` | **Nuevo.** Botón ⓘ y panel lateral. |
| `src/components/charts/TasaLineChart.tsx` | **Nuevo.** Gráfica de tasa integrada y TIIE. |
| `src/pages/FichasTecnicas.tsx` | **Nuevo.** Página con todas las fichas. |
| `src/pages/deuda/DetalleCredito.tsx` | Reescrito: periodo, indicadores, expediente, historial, tasas, disposiciones y documentos. |
| `src/types.ts`, `src/data/seed.ts`, `src/data/generate.ts` | Historial de sobretasa; cambios ilustrativos; intereses con sobretasa vigente. |
| `src/pages/deuda/ExploradorDeuda.tsx` | Tasa vigente. |
| `src/components/charts/ChartFrame.tsx`, `src/pages/Inicio.tsx`, `src/pages/Composicion.tsx` | Botones ⓘ. |
| `src/App.tsx`, `Sidebar.tsx`, `routeTitles.ts` | Ruta y menú de fichas. |

## 6. Pruebas y verificación

| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 39 de 39 pasan |
| `npm run build` | OK |
| Prueba automatizada en navegador | BX 537: 9.55 % en junio 2025 y 9.70 % en julio 2025; aviso de BX 254; panel de ficha; página con 7 fichas; sin errores en consola |
| Revisión visual | Detalle de BBVA, historial y gráfica de tasas, tabla de 9 disposiciones, documentos, panel de ficha |

**Casos cubiertos por pruebas:**
- El historial cierra cada versión el día anterior al cambio.
- Corte histórico usa la sobretasa vigente entonces (BX 537: 0.55 % en junio 2025, 0.70 % en julio 2025).
- Los pagos usan la sobretasa vigente en su mes.
- Crédito sin cambios: una sola versión e igual sobretasa en todo el horizonte.
- BBVA: 9 disposiciones registradas, 3 con datos, 6 sin importes, sin inventar ninguno.
- BX 254: se señalan las disposiciones de ejemplo que no existen en el archivo.
- Crédito sin archivo registrado: sin falsas diferencias.
- Cuenta y fuente de pago quedan pendientes.
- Cada ficha tiene todos sus campos y estado no validado.

## 7. Cómo verlo en local

```bash
npm install
npm run dev
```

| Caso | Enlace |
|---|---|
| BBVA con 9 disposiciones | http://localhost:5173/#/deuda/bbva-806?periodo=2026-08 |
| BX 537 antes del cambio de sobretasa | http://localhost:5173/#/deuda/bx-537?periodo=2025-06 |
| BX 537 después del cambio | http://localhost:5173/#/deuda/bx-537?periodo=2025-07 |
| Disposiciones que difieren del archivo | http://localhost:5173/#/deuda/bx-254?periodo=2026-08 |
| Bono cupón cero | http://localhost:5173/#/deuda/banobras-cero?periodo=2026-08 |
| Fichas técnicas | http://localhost:5173/#/fichas |

### Demo en 5 pasos
1. Abre **Deuda → BBVA 806**: revisa el expediente y los campos pendientes de captura.
2. Baja a **Disposiciones**: aparecen las 9 del archivo, 6 sin importes.
3. Abre **Banamex BX 537** y elige **Mes → junio 2025**: sobretasa 0.55 %, tasa 9.55 %.
4. Cambia a **julio 2025**: sobretasa 0.70 % (ilustrativo), tasa 9.70 %, y la etiqueta "Vigente al corte" se mueve en el historial.
5. Pulsa el ícono **ⓘ** junto a "Tasa integrada vigente" para ver la ficha técnica.

## 8. Pendientes de validación con Geovanni

1. ¿Los campos del expediente son los que necesita? ¿Falta alguno (p. ej. fiduciario, número de contrato)?
2. ¿Puede compartir el historial real de sobretasas y sus fechas de vigencia para reemplazar los cambios ilustrativos?
3. Estructura de disposiciones: los archivos reales difieren del prototipo en BBVA, Santander y Banamex. ¿Confirma las disposiciones de cada crédito?
4. ¿Las definiciones y fórmulas de las fichas técnicas son correctas? ¿Qué indicadores faltan?
5. ¿Qué datos de la cuenta de pago se pueden mostrar y a quién?

## 9. Datos que faltan (no se inventaron)

- Fuente de pago, porcentaje afectado y cuenta de pago de cada crédito.
- Documentos contractuales (fuente F9).
- Importes de las disposiciones que solo están en los archivos fuente.
- Historial real de sobretasas y TIIE oficial de Banxico.
- Periodicidad real de amortización por contrato.

## 10. Fuera de alcance de A03

- Carga y consulta de documentos (requiere almacenamiento; iteración D).
- Cálculo de intereses con días / 360 y recálculo independiente (reglas §2 del handover; se puede priorizar en B03).

---

## Anexo · 22 oct 2026 · Expediente integral por financiamiento

| Campo | Valor |
|---|---|
| Solicitud | El detalle de cada financiamiento como expediente integral (campos de Geovanni, documentos vinculados, disposiciones, tasa vigente en el periodo) |
| Rama | `feat/deuda-iteracion-C` (rama actual; hereda A y B) |
| Commits | `da262f8` … `72d122a` |
| Estado | Implementado en rama · QA técnico automatizado OK · pendiente de validar con Geovanni |

### Qué cambió
- **Expediente por secciones:** Identificación, Montos y fechas, Amortización, Tasas, Registros y Condiciones contractuales. Son **36 campos**, incluidos todos los que pidió Geovanni: acreedor, cuenta bancaria, monto contratado, fechas de contratación y disposiciones, amortizaciones, tasas, registros, vencimiento y condiciones contractuales.
- **Origen y trazabilidad por campo:** cada valor indica si viene del archivo fuente, del prototipo, si es derivado o si no tiene fuente, y qué documento lo completaría.
- **"Pendiente de información"** en todo lo que no tiene fuente: 19 campos por crédito, entre ellos cuenta bancaria, fuente de pago, condiciones contractuales y fecha de inscripción RPU. Ningún valor inventado.
- **Disposiciones múltiples:** tabla con disposición, estado, **fecha e importe individuales**, hoja del archivo fuente, **capital amortizado al corte** (monto dispuesto − saldo), saldo y último pago al corte. Las que solo existen en el archivo fuente (BBVA Cuarta a Novena) muestran "Pendiente de información" en fecha e importe.
- **Historial de sobretasa en el periodo:** solo muestra las versiones vigentes hasta el corte seleccionado. La vigente aparece como "Vigente en el periodo" y las modificaciones posteriores **no se muestran** (se avisa cuántas hay). Cada versión indica su **documento de respaldo** (contrato o convenio modificatorio) como "Pendiente de información".
- **Documentos del expediente**, agrupados y **vinculados al crédito** con identificador `crédito:documento`:
  - Contrato, convenios (uno por cada cambio de sobretasa), tabla de amortización contractual, constancia RPU, decreto y fideicomiso: "Pendiente de información", sin ligas.
  - Pagos registrados por disposición: **"Abrir (demostración)"** al historial de pagos con su origen.
  - Archivo operativo del área (p. ej. `Crédito BBVA.xlsm`): **referencia de origen**, fuera del prototipo.

### Corrección incluida
"Capital amortizado al corte" sumaba solo los pagos registrados desde enero de 2024 y no conciliaba con el saldo (BBVA: $233.8 M + $226.5 M ≠ $806 M). Ahora es **monto dispuesto − saldo al corte**, que concilia por construcción.

### Archivos
| Archivo | Cambio |
|---|---|
| `src/data/expediente.ts` (+ prueba) | `camposExpediente` (36 campos con origen y trazabilidad) y `documentosDe` (documentos vinculados). |
| `src/data/tasas.ts` | `historialHastaCorte`: historial tal como se conocía al corte. |
| `src/data/generate.ts` | Exporta el nombre del archivo de origen por acreedor. |
| `src/pages/deuda/DetalleCredito.tsx` | Expediente por secciones, historial por periodo con respaldo, disposiciones ampliadas y documentos por grupo. |
| `docs/expediente_campos_pendientes.md` | **Nuevo.** Campos y documentos pendientes y la fuente que completa cada uno. |

### Pruebas y verificación
| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 137 de 137 pasan (7 nuevas) |
| `npm run build` | OK |
| Prueba en navegador | BBVA: 36 campos y 19 pendientes, 9 disposiciones, documentos con "Abrir (demostración)"; BX 537 en junio 2025 muestra solo 0.55 % y avisa 1 modificación posterior; en julio 2025, 0.70 % vigente; sin errores en consola |

**Casos cubiertos por pruebas nuevas:** secciones y campos pedidos; pendientes con valor nulo y fuente faltante; origen y trazabilidad de todo valor; sin corte, saldo, amortizado y tasa quedan pendientes; documentos con ids únicos ligados al crédito, un convenio por cambio de sobretasa y rutas internas solo a disposiciones existentes; historial que oculta cambios posteriores al corte; amortizado + saldo = dispuesto.

### Cómo verlo
- http://localhost:5173/#/deuda/bbva-806?periodo=2026-08
- http://localhost:5173/#/deuda/bx-537?periodo=2025-06 y luego `periodo=2025-07`

### Pendiente de validar con Geovanni
Ver `docs/expediente_campos_pendientes.md`: documentos que SAFIN puede compartir, quién puede ver la cuenta bancaria y qué condiciones contractuales quiere ver primero.
