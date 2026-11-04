# Iteración visual · Catálogo de reportes institucionales (mock UI)

**Rama:** `feat/operacion-mensual-it07` · **Fecha:** 2026-11-05 · **Responsable:** Paco Reyes
**Alcance:** capa visual de catálogo y previsualización. No genera reportes institucionales, no cambia el motor, el historial, el circuito DEMO ni los generadores de Formato 01/02, ejecutivo y técnico.

## Qué cambió
- **`/reportes` · Catálogo de reportes:** grid de 19 tarjetas (17 institucionales del libro «05 Reporte 2T2026 General» y la auditoría + Reporte ejecutivo + Reporte de operación mensual). Cada tarjeta: código, nombre, tipo, estado, descripción breve, periodicidad, **Previsualizar** y **Descargar**. Buscador y filtros Todos / Institucionales / Técnicos / Ejecutivos (en la URL). Las secciones exportables quedan en un bloque plegable.
- **Estados:** Preliminar (F01), Borrador institucional (F02), Demo visual (15 sin generador), Disponible en el prototipo (ejecutivo y técnico). Toda vista previa demo lleva además «No oficial».
- **Previsualizar:** F01, F02, ejecutivo y técnico abren su vista funcional existente. Los demás abren `/reportes/:id` con una vista previa formal (`VistaPreviaReporteMock`): volver al catálogo, cambiar de reporte, periodo demo (solo visual), descargar (demo), advertencia «Esta es una previsualización de demostración…», documento con encabezado, metadatos, resumen, tablas con totales, notas metodológicas y espacios de firmantes.
- **Descargar:** diálogo «Descargar PDF (demo)» / «Descargar Excel (demo)»; al elegir, aviso «Descarga demo simulada. La generación institucional real está pendiente de implementación.» No se genera ni descarga ningún archivo.

## Datos demo
Centralizados en `src/data/reportes/visual.ts`: cuatro créditos ficticios (Banobras, BBVA, Santander, Banamex) y supuestos macro ilustrativos. Coherentes en todos los reportes: saldo final = saldo inicial + disposiciones − amortizaciones (2,690 → 2,665 millones), intereses 119.5 millones, servicio de la deuda = amortización + intereses; la cuenta pública 2025 termina donde empieza el trimestre 2026. No son cifras de SAFIN, INEGI ni de la cuenta pública, ni se conectan al motor.

## Archivos
Nuevos: `src/data/reportes/visual.ts`, `src/components/reportes/CatalogoVisual.tsx`, `src/pages/reportes/VistaPreviaReporteMock.tsx`, `src/pages/reportes/catalogoVisual.test.tsx`, `e2e/catalogo-reportes.spec.ts`. Modificados: `CatalogoReportes.tsx` (rediseño), `DetalleReporte.tsx` (delegación a la vista demo cuando no hay generador), `AppLayout.tsx` (migas), `mapa.ts` (título «Catálogo de reportes»), y dos pruebas que entraban por el catálogo anterior (`reporteOperacion.test.tsx`, E2E-16 y E2E-24) con la misma verificación por la nueva tarjeta. `catalogo.ts` (matriz de cobertura) no cambia.

## Pruebas (resultados reales)
- Vitest: 39 archivos · **487 aprobadas** (6 nuevas del catálogo visual).
- Playwright: **51 aprobadas** en la corrida completa (3 nuevas: grid, filtros, 3 vistas previas, regreso, descarga demo sin archivo, cambio de reporte, móvil 390 px sin desbordamiento y axe sin violaciones graves en catálogo y dos vistas previas).
- TypeScript y build correctos.

## Pendiente (fuera de alcance)
Generación real de PDF/Excel institucional, cálculos normativos, PIB e ingresos reales, coberturas reales, validación de estructuras con el área, firmas y autorización.
