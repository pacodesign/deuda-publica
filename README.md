# Prototipo — Deuda Pública

Prototipo funcional navegable para validar con usuarios reales una capa web de
consulta, consolidación, análisis e histórico de Deuda Pública. Ver
`prototipo_deuda_publica_especificacion.md` para el detalle funcional completo.

No sustituye SIACAM ni los Excel operativos: es una solución satélite con
**datos simulados**. La carga de archivos está simulada (no hay parser real de
Excel) y no hay backend: todo corre en el navegador a partir de datos mock
generados en el arranque de la app.

## Ejecutar localmente

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`. También existen `npm run build` (build de
producción) y `npm run preview` (sirve el build).

## Estructura

```
src/
  data/          Modelo de datos mock y toda la lógica de agregación
    seed.ts        Créditos y disposiciones — ÚNICO archivo a editar para
                    cambiar montos, bancos, fechas, tasas, etc.
    generate.ts     Genera pagos, saldos y cortes a partir de seed.ts
    queries.ts      Agregaciones: saldos, composición, fotografías históricas
    consultaEngine.ts  Motor de la Consulta Personalizada (pantalla "Pagos")
    reportPreview.ts   Generadores de la vista previa de reportes
    reportes.ts     Catálogo de reportes y firmantes
  pages/         Una carpeta/archivo por vista (Inicio, Deuda, Pagos, etc.)
  components/    UI reutilizable (tablas, tarjetas, gráficas, layout)
  types.ts       Tipos compartidos del modelo de datos
```

## Cómo editar los datos mock

Todos los números que ve la app (saldos, pagos, intereses, composición,
reportes) se calculan a partir de **`src/data/seed.ts`**. Para cambiar un
crédito, monto, tasa o agregar un acreedor nuevo, basta con editar ese
archivo — el resto de las pantallas se mantiene consistente automáticamente
porque los pagos, saldos y cortes históricos se recalculan desde ahí.

- Créditos y disposiciones: array `CREDITOS_SEED`.
- Tabla de TIIE mensual mock: `TIIE_MENSUAL`.
- Horizonte de datos (actualmente 2024-01 a 2026-08) y corte "actual":
  `HORIZONTE_INICIO`, `HORIZONTE_FIN`, `CORTE_ACTUAL`.

## Cómo editar textos y etiquetas

Los textos viven directamente en cada archivo de `src/pages` y
`src/components` (no hay capa de i18n): son componentes de React con JSX y
texto en español plano, fáciles de ubicar y modificar por pantalla.

## Escenarios de prueba cubiertos

1. Saldo total de la deuda al cierre de junio 2026 → Histórico.
2. Saldo de BBVA 806 → Explorador de deuda / Detalle de crédito.
3. Intereses pagados de BBVA 806 en 2026 → Pagos (consulta agrupada por
   crédito, tipo "Intereses", periodo 2026).
4. Pagado durante la administración → Pagos, escenario rápido.
5. Vista previa del Formato 02 para el 2º trimestre 2026 → Reportes.
6. Simular carga del cierre de agosto 2026 → Cargas.

## Fuera de alcance (intencional)

SIACAM, contabilidad, autorización de pagos, cálculo financiero real,
integración con bases institucionales, administración de usuarios. Ver la
especificación para el listado completo.
