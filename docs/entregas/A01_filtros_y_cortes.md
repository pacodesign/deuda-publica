# Entrega A01 · Filtros de periodo y semántica de saldos y flujos

| Campo | Valor |
|---|---|
| Iteración | A — Núcleo operativo validado |
| Prompt | `docs/paquete_estrategia/prompt_A01_filtros_y_cortes.md` |
| Fecha | 21 de octubre de 2026 |
| Rama | `feat/deuda-iteracion-A` |
| PR | https://github.com/pacodesign/deuda-publica/pull/1 |
| Commits | `61d216c` … `5c5b078` (código), checklist actualizado en commit posterior |
| Estado | **Implementado en rama** — QA técnico automatizado OK. Falta revisión interna y validación con Geovanni. **No validado por SAFIN.** |

> Todas las cifras del prototipo son **DEMOSTRACIÓN · datos no oficiales**. Esta entrega cambia cómo se consultan y presentan, no su origen.

---

## 1. Problema que atiende

En la validación del 13 de octubre, Geovanni pidió consultar por corte mensual, trimestral, anual y personalizado, y separar el **saldo a la fecha de corte** de lo **acumulado de capital e intereses**. El prototipo solo permitía elegir un mes, y en algunos lugares mezclaba ambas cosas.

## 2. Situación antes del cambio (auditoría)

- Los cortes eran solo mensuales (enero 2024 a agosto 2026). El saldo de cada corte ya se calculaba correctamente.
- **Inicio** y **Histórico** tenían cada uno su propio selector de corte; la selección se perdía al cambiar de pantalla.
- **Inicio** siempre sumaba los pagos de enero al mes elegido; no había trimestre, rango ni comparación con el año anterior.
- **Histórico** mostraba "capital acumulado desde enero 2024", que en realidad es solo el inicio de los datos de ejemplo.
- **Consulta personalizada (Pagos)** tenía tres problemas:
  - La fecha de agosto 2026 estaba fija en el código.
  - "Pagos → Mostrar: Saldo" devolvía capital + intereses, o sea un flujo llamado saldo.
  - Los saldos agrupados por año o mes caían a agrupación por crédito sin avisar.
- No había pruebas automáticas ni lint.

## 3. Reglas aplicadas

Coinciden con el prompt A01 y con `07_reglas_de_calculo.md` del handover de Víctor.

| Concepto | Tipo | Cómo se calcula en un periodo |
|---|---|---|
| Saldo insoluto | Existencia (stock) | Se toma del **último mes cerrado** del periodo. Nunca se suma entre meses. |
| Créditos activos | Existencia | Al mismo corte que el saldo. |
| Amortizaciones de capital | Flujo | Suma de los meses del periodo que tienen corte. |
| Intereses pagados | Flujo | Suma de los meses del periodo que tienen corte. |

**Ejemplo de prueba:** el tercer trimestre (Q3) suma julio + agosto + septiembre en flujos, pero el saldo es solo el de septiembre.

## 4. Qué se añadió

### Selector de periodo compartido
- Opciones: **Mes, Trimestre, Año, Personalizado** (rango desde/hasta por mes).
- La selección se conserva al navegar entre pantallas y queda en el enlace, por ejemplo `?periodo=2026-Q3`. Un enlace compartido abre el mismo periodo.
- Los trimestres y años que aún no cierran aparecen como "(en curso)".
- Si un rango tiene la fecha inicial después de la final, se muestra un error y se conserva el último periodo válido.
- Si el enlace pide un periodo sin datos, el selector lo muestra como "(sin corte)" en lugar de aparentar otro mes.

### Avisos de cobertura
- **Completo:** indica el mes del saldo y cuántos meses suman los flujos.
- **Parcial** (ej. Q3 2026 sin septiembre): indica qué meses faltan y aclara que el saldo es el del último cierre disponible (agosto), **no** el del cierre del periodo.
- **Sin corte** (ej. octubre 2026): aviso y pantalla vacía; no se muestra ninguna cifra.

### Inicio
- Dos bloques rotulados:
  - **Existencias al cierre · no se suman entre periodos**: saldo insoluto y créditos activos.
  - **Flujos del periodo · suma de pagos**: amortizaciones de capital e intereses pagados.
- **Comparar con año anterior** (opcional):
  - Saldo frente a **diciembre del año anterior**.
  - Flujos frente a **los mismos meses del año anterior** (si el periodo es parcial, se comparan solo los mismos meses disponibles).
  - Variación en pesos y en porcentaje, en pesos corrientes.
  - Si el año anterior no tiene datos (ej. 2024), dice "sin corte comparable".
  - Colores neutros: subir o bajar no se pinta como bueno o malo.
- La gráfica de evolución y la composición usan el corte de saldo del periodo elegido.

### Pagos (consulta personalizada)
- Usa el mismo selector de periodo.
- Los saldos se toman del último cierre del periodo; ya no hay fecha fija.
- Se quitó "Mostrar: Saldo" en pagos (el saldo se consulta eligiendo "Saldos").
- Al elegir "Saldos", la agrupación por año o mes deja de estar disponible y se reinicia a "Banco".
- El resultado indica el periodo y, para saldos, el mes de cierre usado.

### Histórico
- Sigue siendo una fotografía de un mes.
- "Saldo total" pasa a "Saldo insoluto al cierre".
- Los acumulados aclaran que suman desde el inicio de los datos del prototipo (enero 2024).

### Leyenda de datos demo
- En todas las pantallas y en la barra lateral: **DEMOSTRACIÓN · datos no oficiales**.

## 5. Cambio de cifra visible

El escenario rápido **"Pagado durante la administración"** ahora suma desde **octubre 2024**, como dice su descripción. Antes sumaba desde enero 2024, por lo que el monto mostrado baja.

## 6. Archivos

| Archivo | Cambio |
|---|---|
| `src/utils/periodos.ts` | **Nuevo.** Funciones puras: crear, validar, leer/escribir en URL y resolver periodos contra los cortes disponibles. |
| `src/components/ui/PeriodoSelector.tsx` | **Nuevo.** Selector de periodo y aviso de cobertura. |
| `src/utils/periodos.test.ts` | **Nuevo.** 12 pruebas. |
| `src/data/queries.test.ts` | **Nuevo.** 5 pruebas. |
| `src/data/consultaEngine.test.ts` | **Nuevo.** 4 pruebas. |
| `src/data/queries.ts` | Flujos por meses, resumen por periodo y comparativo. Las funciones previas no cambian. |
| `src/data/consultaEngine.ts` | Consulta por periodo; sin fecha fija; sin "Saldo" como flujo. |
| `src/context/AppStateContext.tsx` | Periodo y comparación compartidos; sincronía con la URL. |
| `src/pages/Inicio.tsx` | Existencias vs flujos y comparación. |
| `src/pages/ConsultaPersonalizada.tsx` | Usa el selector compartido. |
| `src/pages/Historico.tsx` | Etiquetas corregidas. |
| `src/components/ui/StatCard.tsx` | Línea opcional de detalle (para la comparación). |
| `src/components/ui/States.tsx`, `src/components/layout/Sidebar.tsx` | Leyenda DEMOSTRACIÓN. |
| `package.json` | Vitest y script `npm test`. |

## 7. Pruebas y verificación

| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 21 de 21 pasan |
| `npm run build` (incluye verificación de tipos) | OK |
| Lint | No existe en el proyecto; la verificación de tipos de `tsc` corre en el build |
| Capturas revisadas | Q3 2026 parcial, Q3 2025 completo, Q2 2024 sin comparativo, octubre 2026 sin corte, rango personalizado en Pagos, vista de 520 px de ancho |

**Casos cubiertos por pruebas:**
- Q3 completo: flujos jul+ago+sep; saldo de septiembre; el saldo no es la suma de los tres meses.
- Q3 2026 sin septiembre: parcial; no sugiere saldo de septiembre.
- Año parcial 2026: enero a agosto; coincide con el acumulado del ejercicio previo.
- Rango que empieza antes de enero 2024: parcial.
- Periodos sin cortes (2023, Q4 2026, septiembre 2026): sin saldo y flujos en cero.
- Fechas inválidas y rangos invertidos: rechazados.
- Comparativo: diciembre previo y mismos meses del año anterior; sin comparativo en 2024.
- Consulta: Q3 suma tres meses; saldos de un trimestre usan su cierre; periodo sin cortes devuelve vacío.

## 8. Cómo verlo en local

```bash
npm install
npm run dev
```

Abre http://localhost:5173/. Enlaces directos:

| Caso | Enlace |
|---|---|
| Trimestre en curso (periodo parcial) | http://localhost:5173/#/?periodo=2026-Q3 |
| Trimestre completo | http://localhost:5173/#/?periodo=2025-Q3 |
| Mes sin corte | http://localhost:5173/#/?periodo=2026-10 |
| Pagos con rango personalizado | http://localhost:5173/#/pagos?periodo=2025-03_2026-02 |

### Demo en 5 pasos
1. En Inicio, elige **Trimestre → Tercer trimestre 2026 (en curso)**: aparece el aviso de periodo parcial.
2. Cambia a **Tercer trimestre 2025**: el saldo es el de septiembre y los flujos suman julio a septiembre.
3. Activa **Comparar con año anterior** y revisa las variaciones en las tarjetas.
4. Ve a **Pagos**: el periodo sigue seleccionado. Elige **Saldos** y ejecuta la consulta.
5. Abre `#/?periodo=2026-10`: aparece el aviso "sin cortes" y la pantalla vacía.

## 9. Pendientes de validación con Geovanni

1. **Periodo parcial:** hoy se muestran los flujos de los meses disponibles y el saldo al último cierre, con aviso. La alternativa sería no mostrar nada hasta que cierre el periodo.
2. **Comparación nominal:** en pesos corrientes, sin ajuste por inflación (INPC). La variación real queda para la iteración B.
3. **Rango personalizado por mes**, no por día, porque los cortes son mensuales.
4. **"Corte publicado" = mes con datos cargados.** El prototipo aún no distingue entre un corte cargado y uno publicado.

## 10. Fuera de alcance de A01

- El detalle de crédito y disposición sigue usando el corte actual → **A03**.
- Los reportes siguen con su propio selector de periodo → **A04**.

## 11. Decisiones registradas (21 oct 2026)

- Se agrega Vitest para probar reglas de corte y cálculo.
- Exportación futura (A02/A04): `html-to-image` para PNG/SVG, `exceljs` para Excel, PDF por impresión del navegador.
- No hay transcripciones del 13 y 20 de octubre; se trabaja con la estrategia y el handover de Víctor.
- Identidad: paleta guinda del Gobierno Federal, sin logos por ahora y con colores neutros para la lectura de datos.
- El paquete de estrategia se versiona en `docs/paquete_estrategia/`; el handover de Víctor queda fuera del repo.

El registro completo está en `docs/paquete_estrategia/02_checklist_backlog.md`.
