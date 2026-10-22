# Entrega B04 · Proyección básica de pagos (simulación)

| Campo | Valor |
|---|---|
| Iteración | B — Valor estratégico interpretable |
| Prompt | `docs/paquete_estrategia/prompt_B04_proyeccion_basica.md` |
| Fecha | 22 de octubre de 2026 |
| Rama | `feat/deuda-iteracion-B` (sin PR a `main`) |
| Commits | `3100a21` … `44debaa` |
| Estado | **Implementado en rama** — QA técnico automatizado OK. Falta revisión interna y validación con Víctor. |

> **SIMULACIÓN · escenario hipotético** sobre datos de demostración. No es una obligación contractual ni un calendario confirmado.

---

## 1. Problema que atiende

Víctor propuso proyectar los pagos futuros con supuestos visibles. El prompt pide un **escenario hipotético** que separe capital e intereses, desglose por crédito, deje variar solo supuestos documentados (y revertirlos), marque todo como SIMULACIÓN y no incluya refinanciamiento ni coberturas.

## 2. Situación antes del cambio

- El prototipo genera sus pagos con un calendario **lineal** por disposición e intereses de saldo × tasa ÷ 12. No hay tablas de amortización contractuales.
- No había ninguna proyección.
- El handover (07 §9) define la proyección (calendario contractual o lineal, TIIE + choque + sobretasa, días/360) y anota que su mock simplifica con 30 días.
- Faltantes conocidos: disposiciones del archivo fuente sin importes (A03), bono cupón cero cuyo capital no paga el Estado, crédito liquidado.

## 3. Qué se añadió

### Pantalla "Proyección · simulación" (`/proyeccion`)
- **Franja fija de SIMULACIÓN** al inicio de la pantalla.
- **Supuestos:**
  - Variables: **choque sobre la TIIE** de −200 a +200 pb en pasos de 25, y **horizonte** de 12, 24 o 36 meses o hasta el vencimiento.
  - Base mostrada: TIIE 7.25 % (último valor observado) → TIIE supuesta.
  - **Supuestos fijos** siempre visibles: calendario lineal, TIIE constante, sobretasa vigente constante, intereses = saldo × tasa ÷ 12, sin nuevas disposiciones, refinanciamientos, prepagos ni coberturas.
  - Botón **Restablecer supuestos**.
- **Indicadores:** capital proyectado, intereses proyectados y créditos que liquidan en el horizonte.
- **Gráfica mensual** de capital e intereses, cada uno en su segmento: los últimos **12 meses observados en color sólido** y la **simulación en tono claro**, separados por la línea **"Inicio de la simulación"**. El tooltip indica si el mes es observado o SIMULACIÓN.
- **Tabla por crédito:** saldo al corte base, capital e intereses proyectados, saldo al final del horizonte, tasa supuesta, sobretasa y último mes proyectado (con "liquida" si termina dentro del horizonte).
- **Exclusiones y faltantes** visibles: bono cupón cero (capital cubierto por el Gobierno Federal), crédito liquidado al corte y créditos cuyo archivo fuente registra disposiciones sin importes (la simulación puede subestimar sus pagos).
- **Agregar al reporte** con los supuestos elegidos. El PDF y el Excel llevan SIMULACIÓN en el título, los supuestos y las exclusiones en las notas, y una advertencia en el documento.

### Reglas
- Base: saldos al **último corte** (agosto 2026). La simulación empieza en septiembre 2026.
- Capital mensual = saldo al corte ÷ meses restantes al vencimiento; el último mes liquida el residuo. Sin pagos después del vencimiento.
- Intereses = saldo al inicio del mes × (TIIE supuesta + sobretasa vigente) ÷ 12.
- Lo observado y lo simulado **nunca comparten un mes**.

### Ajustes transversales
- El pie de las gráficas tiene una tercera variante: "Simulación · escenario hipotético".
- En el PDF, gráfica y tabla pueden ir en páginas distintas si no caben juntas; la gráfica nunca se parte.

## 4. Lectura rápida (datos de demostración, horizonte 24 meses)

| Escenario | Capital proyectado | Intereses proyectados |
|---|---|---|
| Sin choque (TIIE 7.25 %) | $507,151,112.23 | $80,875,611.42 |
| +100 pb (TIIE 8.25 %) | $507,151,112.23 | $91,428,335.41 |

Con +100 pb los intereses suben $10.6 M en 24 meses y el capital no cambia.

## 5. Archivos

| Archivo | Cambio |
|---|---|
| `src/data/proyeccion.ts` (+ prueba) | **Nuevo.** Simulación, supuestos, exclusiones, observado de los últimos meses e id del bloque con los supuestos. |
| `src/components/charts/ProyeccionChart.tsx` | **Nuevo.** Observado contra simulación. |
| `src/pages/Proyeccion.tsx` | **Nuevo.** Pantalla. |
| `src/data/reportes/bloques.ts` | Bloque "Proyección de pagos · SIMULACIÓN". |
| `src/components/reportes/GraficaDeBloque.tsx`, `src/pages/reportes/ReporteEjecutivo.tsx` | Gráfica en el reporte, advertencia de simulación y paginación. |
| `src/components/charts/ChartFrame.tsx` | Pie "Simulación". |
| `src/App.tsx`, `Sidebar.tsx`, `icons.tsx`, `routeTitles.ts` | Ruta, menú e ícono. |

## 6. Pruebas y verificación

| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 95 de 95 pasan |
| `npm run build` | OK |
| Prueba automatizada en navegador | Escenario base, +100 pb (intereses suben, capital igual), horizonte hasta vencimiento, restablecer, agregar al reporte, PDF y Excel; sin errores en consola |

**Casos cubiertos por pruebas:**
- **Fechas:** inicia el mes siguiente al corte; respeta el horizonte; no hay pagos después del vencimiento.
- **Real vs proyectado:** no comparten meses; el observado termina en el corte.
- **Coherencia:** hasta el vencimiento, capital proyectado = saldo al corte; sumas por mes = sumas por crédito.
- **Sensibilidad:** +100 pb sube intereses (≈ saldo × 1 % ÷ 12 el primer mes) sin cambiar capital; −100 pb los baja.
- **Faltantes:** bono cupón cero excluido; disposiciones sin importes señaladas; crédito liquidado informado.
- **Supuestos documentados:** el id del bloque rechaza choques u horizontes fuera de los permitidos.

## 7. Cómo verlo en local

```bash
npm install
npm run dev
```

Abre http://localhost:5173/#/proyeccion

### Demo en 5 pasos
1. Abre **Proyección · simulación** y lee la franja y los supuestos fijos.
2. Elige un choque de **+100 pb**: suben los intereses, el capital no cambia.
3. Cambia el horizonte a **Hasta vencimiento**: la simulación llega a febrero de 2032.
4. Pulsa **Restablecer supuestos**.
5. Pulsa **Agregar al reporte** y descarga el PDF y el Excel: SIMULACIÓN en el título, supuestos y exclusiones.

## 8. Pendientes de validación (Víctor)

1. ¿Los supuestos variables son los útiles? (choque de TIIE, horizonte).
2. Fuente de la trayectoria de TIIE (curva de mercado o consenso; pendiente P-09).
3. Tablas de amortización contractuales por crédito para reemplazar el calendario lineal.
4. Convención días/360 y fecha de determinación de tasa.
5. Tratamiento del bono cupón cero en el perfil de vencimientos (capital cubierto al vencimiento).

## 9. Fuera de alcance de B04

- Refinanciamiento, coberturas y simuladores de riesgo (fuera del primer corte).
- Proyección desde un corte histórico (back-testing).
