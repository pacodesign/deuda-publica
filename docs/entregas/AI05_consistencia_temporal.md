# AI05 · Consistencia temporal entre vistas

**Estado:** implementado en rama `feat/deuda-consistencia-temporal` (creada desde `feat/deuda-reportes`). QA técnico automatizado OK; **falta revisión interna**.
**Fecha:** 2026-10-27 · **Commit:** `ec86a22`

## 1. Clasificación de cada referencia temporal

Tipos: **S** = corte de sistema (último corte cargado) · **C** = corte de consulta (periodo compartido) · **F** = periodo de flujo (meses del periodo) · **K** = fecha contractual · **P** = fecha de publicación oficial · **G** = fecha de generación.

| Dónde | Uso | Tipo | ¿Correcto? / acción |
|---|---|---|---|
| `seed.ts` `CORTE_ACTUAL` → `DISPONIBILIDAD.ultimo` | Último mes con datos; límite de periodos disponibles y "en curso" | S | Correcto |
| `AppStateContext` valor inicial | Periodo inicial sin `?periodo=` = mes del último corte | S → C | Correcto (punto de partida) |
| Barra superior "Corte activo" y subtítulo "Información actualizada al…" | Mostraban el corte de sistema como si fuera el consultado | S | **Corregido**: "Último corte cargado" y "Periodo consultado: …" separados |
| Inicio, Composición, Costo, Consulta, Formato 01 | Saldo al cierre y flujos del periodo | C + F | Correcto (verificado por pruebas) |
| Explorador de deuda | Saldo, estatus y tasa | C | Corregido en AI03 (usaba `CORTE_ACTUAL`) |
| Detalle de disposición | Saldo y movimientos | C | Corregido en AI03 (usaba el último pago) |
| Detalle de crédito · costo anual | `serieCosto('anio', id)` sin límite | F | **Corregido**: con junio de 2025 mostraba 2025 completo y 2026 |
| Detalle de crédito · historial de sobretasa | Sin corte caía a `DISPONIBILIDAD.ultimo` | C | **Corregido**: sin corte no muestra vigencia |
| Histórico | Selector local con `CORTE_ACTUAL` por defecto, independiente | C | **Corregido**: usa y modifica el periodo compartido; sin corte, estado vacío |
| Sistema de Alertas | Medición de SHCP elegida localmente (por defecto, la más reciente) | P | **Ajustado**: la medición inicial sale del periodo consultado; aviso si no coincide |
| Proyección | Base en `DISPONIBILIDAD.ultimo`; 12 meses observados antes | S | Excepción intencional (ver §3), ahora con aviso |
| Formato 02 | Trimestre que contiene el periodo; acumulado enero–corte | C + F | Correcto, con aviso de ajuste a trimestre |
| Reporte ejecutivo | Cada elemento conserva su periodo | C por elemento | Excepción intencional: advierte "periodos mixtos" |
| Vista de sección `?p=` | Periodo de la gráfica de origen | C | Correcto (prioriza el de origen) |
| Captura municipal | Meses abiertos por SAFIN; `new Date()` para meses abribles y marcas de envío | Operativo | Excepción intencional |
| Cargas | Siguiente mes al último corte | S | Excepción intencional |
| Explorador: contratación y vencimiento; filtro "Año de contratación" | Atributo del crédito | K | Separado del periodo (AI03) |
| Pie "Generado el…", fecha de generación de PDF y Excel | Fecha del sistema al exportar | G | Correcto, separada del corte |
| Escenarios rápidos de Consulta | Fijan periodos predefinidos (último corte, 2026, administración) | C (acción explícita) | Correcto: el usuario cambia el periodo al elegirlos |
| Enlaces internos | No llevaban el periodo: recargar o compartir volvía al último corte | C | **Corregido**: `?periodo=` en todo enlace interno (`conPeriodo`) |
| Consulta con parámetros en la URL | Con Atrás/Adelante podía mostrar el resultado de otra consulta | C | **Corregido**: se vuelve a ejecutar si cambian los parámetros o el periodo |

La declaración de qué vista usa el periodo vive en `src/navegacion/mapa.ts`: el campo `periodo` de cada ruta vale `'compartido'` o un texto que explica la excepción. El shell la muestra bajo el título.

## 2. Reglas que se mantienen

- **Saldos = existencias al cierre.** Nunca se suman entre cortes. Cada fila de una serie es el saldo a su propio cierre.
- **Flujos = suma de los meses del periodo** con corte disponible. En un periodo parcial se suman solo los meses disponibles y el saldo es el del último cierre disponible, con aviso.
- **Sin datos**: ninguna vista inventa cifras ni cae al último corte. Muestran "Sin información para este periodo".
- **Fechas separadas**: contratación y vencimiento (contractuales), medición SHCP (publicación), generación (exportación) y corte (consulta).

## 3. Excepciones intencionales

| Vista | Fecha que usa | Justificación |
|---|---|---|
| Proyección | Último corte cargado | Proyectar desde un corte pasado mezclaría pagos ya observados con supuestos. Aviso visible si el periodo consultado es otro |
| Sistema de Alertas | Medición publicada por SHCP | Son publicaciones trimestrales oficiales; no se recalculan a otro corte. Por defecto, la del periodo consultado o la anterior más cercana. Si no hay (p. ej. 2025), muestra la más reciente con aviso |
| Formato 02 | Trimestre que contiene el periodo | Así es el formato de SAFIN (movimientos acumulados de enero al corte trimestral). Aviso de ajuste |
| Reporte ejecutivo | El periodo de cada elemento | Permite componer reportes comparativos. El documento advierte "periodos mixtos" |
| Captura municipal y Cargas | Meses operativos y siguiente corte | Son procesos de captura, no de consulta |
| Costo anual y trimestral | Solo periodos que cierran hasta el corte | El año (o trimestre) del corte solo aparece si su último cierre disponible es ese corte. No se muestran periodos que terminan después |

## 4. Pruebas

**Automatizadas** (`npm test`: **184/184**, 26 nuevas):
- `src/data/consistenciaTemporal.test.ts`. Para mes pasado, último corte, trimestre parcial, año y rango, comprueba que el saldo al corte coincida en:
  - resumen de Inicio, total por crédito, disposiciones vs su crédito, composición por acreedor y por banca;
  - consulta de saldos, Formato 01, Histórico y evolución.
- En el mismo archivo:
  - Amortizaciones e intereses iguales en resumen, consulta, costo por crédito y Formato 01.
  - El Formato 02 concilia a su corte.
  - Las series no traen filas posteriores al corte y cada fila es una existencia a su cierre.
  - Trimestre parcial y periodo sin datos.
  - Medición de Alertas por corte, nunca posterior.
- `src/navegacion/enlaces.test.ts`: el periodo viaja con los enlaces y no sobrescribe uno explícito; cada ruta declara su uso del periodo.

**En navegador** (Playwright, casos del encargo):

| Caso | Resultado |
|---|---|
| Cambiar de corte (junio 2025) y entrar al detalle de un crédito | Saldo de BBVA igual en Inicio, explorador y expediente ($328,775,510.20). Costo anual solo con 2024 (años ≤ corte) |
| Volver al agregado | Las migas regresan a Inicio con `?periodo=2025-06`. Al recargar, el mismo periodo |
| Comparar saldo, amortizaciones e intereses | Inicio = consulta en los tres ($1,526,973,690.72 · $28,691,911.42 · $9,466,084.16) |
| Trimestre parcial (3T 2026) | Explorador al cierre de agosto 2026 con aviso de periodo parcial |
| Exportar con el corte elegido | Formato 01 de junio 2025: archivo `…-junio-de-2025.xlsx`; portada con periodo y fecha de corte de junio 2025 |
| Periodo sin datos (enero 2023) | Inicio, explorador, Histórico, crédito y Formato 02 muestran "sin información"; ninguno cae al último corte |

Además se verificó en navegador:
- El caso 3 detectó el error de la consulta que no se volvía a ejecutar (corregido).
- Los avisos de excepción de Alertas y Proyección aparecen solo cuando el periodo no coincide.
- No hay desborde a 360 px.

## 5. Pendientes

- Las navegaciones programáticas (`navigate(...)`) no agregan `?periodo=` a la URL; el periodo se conserva en memoria. Un enlace interno posterior lo vuelve a escribir.
- Validar con Geovanni si el costo anual debe mostrar un año parcial hasta el corte consultado (hoy se omite si cierra después).
