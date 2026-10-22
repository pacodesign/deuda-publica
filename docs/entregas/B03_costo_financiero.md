# Entrega B03 · Costo financiero por crédito y cartera

| Campo | Valor |
|---|---|
| Iteración | B — Valor estratégico interpretable |
| Prompt | `docs/paquete_estrategia/prompt_B03_costo_financiero.md` |
| Fecha | 21 de octubre de 2026 |
| Rama | `feat/deuda-iteracion-B` (sin PR a `main`) |
| Commits | `735cd82` … `bbb92d6` |
| Estado | **Implementado en rama** — QA técnico automatizado OK. Falta revisión interna y validación con Geovanni y Víctor. |

> Usa los **datos de demostración** del prototipo. Los cambios de sobretasa son ilustrativos (A03).

---

## 1. Problema que atiende

En la validación del 13 de octubre, Geovanni pidió consultar periodos históricos de sobretasa, y Víctor propuso analizar el costo de la deuda. El prompt pide un análisis **descriptivo**, separando lo **observado** de lo **estimado**, sin extrapolar la frecuencia sin explicarlo.

## 2. Situación antes del cambio

- Cada pago guarda capital, intereses, TIIE, sobretasa vigente y tasa integrada. Desde A03, la sobretasa sale de un historial con vigencias.
- No había vista de costo por periodo ni de cartera, ni tasa promedio ponderada (regla 07 §8 del handover).
- No hay comisiones en los datos.
- Si un mes no tenía TIIE en la tabla, el prototipo repetía en silencio el último valor.

## 3. Qué se añadió

### Pantalla "Costo financiero" (`/costo`)
- Usa el **periodo compartido**. Aviso fijo: qué es observado (pagos, saldos, TIIE, sobretasas) y qué es estimación (tasa implícita); comisiones sin dato.
- **Serie de la cartera**, trimestral o anual, hasta el cierre del periodo elegido. Son dos gráficas separadas porque tienen unidades distintas:
  - **Capital e intereses pagados por periodo** (barras, observados).
  - **Tasas:** tasa promedio ponderada al cierre (línea continua, observada) y tasa implícita anualizada (línea punteada, estimación).
  - Los periodos parciales se marcan con `*`.
  - Vista de tabla: capital, intereses, comisiones (sin dato), saldo al cierre, tasa promedio ponderada, sobretasa promedio ponderada, tasa implícita y estado (completo / parcial con número de meses). La fila final **suma solo flujos**: los saldos y tasas no se suman.
- **Costo por crédito** en el periodo:
  - Gráfica de intereses pagados por crédito, que indica cuándo hubo un cambio de sobretasa en el periodo.
  - Tabla con disposiciones, capital, intereses, comisiones, referencia, TIIE, sobretasa vigente, tasa integrada, tasa implícita y **cambios contractuales en el periodo** (por ejemplo "Sobretasa 0.55 → 0.70 desde 2025-07-01 (ilustrativo)").
- Cada bloque tiene imagen PNG/SVG, ficha técnica (ⓘ) y **Agregar al reporte** (PDF y Excel de A04).

### Detalle de crédito
- Nueva sección **"Costo financiero del crédito"** por año: capital, intereses, comisiones, saldo al cierre, tasa vigente al cierre y tasa implícita, con enlace a la cartera.

### Reglas y casos especiales
- **Tasa promedio ponderada:** Σ(saldo × tasa vigente) / Σ saldo, solo créditos a tasa variable con saldo, al **cierre** del periodo (07 §8).
- **Tasa implícita anualizada (estimación):** intereses pagados / saldo promedio × 12 / meses del periodo. El saldo promedio usa el saldo al inicio de cada mes (cierre + capital pagado en el mes). Refleja la tasa **promedio** del periodo, así que, con la TIIE a la baja, queda por encima de la tasa vigente al cierre.
- **Ausencia de tasa:**
  - Bono cupón cero = "No aplica".
  - Crédito sin pagos en el periodo = "Sin pagos".
  - Mes sin TIIE = sin dato. **Ya no se repite el último valor conocido.**
- **Comisiones:** "Sin dato", nunca cero.

### Ajustes transversales
- Nuevo tipo de celda **tasa** (dos decimales: 8.25 %, antes se veía 8.3 %) en pantalla, PDF y Excel.
- Las tablas anchas se compactan al imprimir para no cortarse.
- Fichas técnicas nuevas: tasa promedio ponderada, sobretasa promedio ponderada y tasa implícita (estimación).

## 4. Lectura rápida · 2025 (datos de demostración)

| Concepto | Valor |
|---|---|
| Capital pagado | $344,302,937.04 |
| Intereses pagados | $113,625,633.21 |
| Tasa promedio ponderada al cierre (dic 2025) | 8.69 % |
| Tasa implícita anualizada (estimación) | 9.54 % |
| Cambio contractual en el año | Banamex BX 537: sobretasa 0.55 → 0.70 desde 01/07/2025 (ilustrativo) |

## 5. Archivos

| Archivo | Cambio |
|---|---|
| `src/data/costo.ts` (+ prueba) | **Nuevo.** Serie por periodo, costo por crédito, promedios ponderados, tasa implícita y cambios contractuales. |
| `src/data/tasas.ts` | Disponibilidad de TIIE (sin repetir el último valor). |
| `src/components/charts/CostoCharts.tsx` | **Nuevo.** Gráficas de flujos y tasas. |
| `src/pages/CostoFinanciero.tsx` | **Nuevo.** Pantalla. |
| `src/pages/deuda/DetalleCredito.tsx` | Sección de costo del crédito. |
| `src/data/reportes/bloques.ts` (+ prueba) | Bloques de costo de la cartera (trimestral, anual) y por crédito; tipo de celda tasa. |
| `src/components/reportes/GraficaDeBloque.tsx`, `TablaBloqueVista.tsx`, `src/utils/excel.ts`, `src/index.css` | Gráficas en el reporte, formato de tasa e impresión de tablas anchas. |
| `src/data/fichasTecnicas.ts` | Tres fichas nuevas. |
| `src/App.tsx`, `Sidebar.tsx`, `icons.tsx`, `routeTitles.ts` | Ruta, menú e ícono. |

## 6. Pruebas y verificación

| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 87 de 87 pasan |
| `npm run build` | OK |
| Prueba automatizada en navegador | Serie trimestral y anual, tabla, costo por crédito, agregar al reporte, PDF (2 páginas, 11 columnas visibles) y Excel; detalle de crédito; sin errores en consola |

**Casos cubiertos por pruebas:**
- Serie trimestral 2024-T1 a 2026-T3 con el último parcial.
- Flujos de la serie = suma de pagos; saldo = existencia al cierre; comisiones sin dato.
- Suma por crédito = cartera en el mismo periodo.
- Tasa promedio ponderada según 07 §8.
- Tasa implícita como estimación cercana a la contractual.
- **Cambio de sobretasa a mitad de periodo:** se reporta y la tasa al corte usa la nueva; sin cambio en un trimestre anterior.
- **Varias disposiciones:** BBVA suma sus 3 disposiciones.
- **Ausencia de tasa:** cupón cero "No aplica"; crédito sin pagos sin tasa implícita; mes sin TIIE sin dato.
- Bloques: la fila final suma solo flujos; cupón cero "No aplica"; cambios listados.

## 7. Cómo verlo en local

```bash
npm install
npm run dev
```

| Caso | Enlace |
|---|---|
| Costo financiero 2025 | http://localhost:5173/#/costo?periodo=2025 |
| Trimestre con cambio de sobretasa (Santander) | http://localhost:5173/#/costo?periodo=2024-Q4 |
| Detalle de crédito con cambio | http://localhost:5173/#/deuda/bx-537?periodo=2025 |

### Demo en 5 pasos
1. Abre **Costo financiero** con el año 2025: barras de capital e intereses por trimestre y tasas debajo.
2. Cambia a **Anual** y luego a **Tabla**: la fila final suma solo flujos.
3. En **Costo financiero por crédito**, cambia a **Tabla**: Banamex BX 537 muestra el cambio de sobretasa del 1 de julio de 2025.
4. Elige el periodo **4T 2024**: Santander 800 muestra su cambio de 0.40 a 0.32.
5. Agrega ambos bloques al reporte y descarga el PDF y el Excel.

## 8. Pendientes de validación (Geovanni, Víctor)

1. Historial real de tasas y sobretasas por crédito (reemplaza los cambios ilustrativos).
2. Comisiones y otros costos: ¿dónde se registran y deben sumarse al costo?
3. Convención de cálculo de intereses (días/360 y fecha de determinación de tasa); el prototipo usa tasa/12.
4. ¿La tasa implícita es útil como contraste, o prefieren solo tasas contractuales?
5. ¿Qué cambios contractuales además de la sobretasa deben listarse (plazo, calendario, garantías)?

## 9. Fuera de alcance de B03

- Recálculo independiente de intereses con días/360 (07 §2).
- Comparación de sobretasas contra el mercado o el Registro Público Único (refinanciamiento, fuera del primer corte).
