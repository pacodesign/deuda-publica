# Entrega B02 · Comparativo entre entidades federativas

| Campo | Valor |
|---|---|
| Iteración | B — Valor estratégico interpretable |
| Prompt | `docs/paquete_estrategia/prompt_B02_comparativo_estatal.md` |
| Fecha | 21 de octubre de 2026 |
| Rama | `feat/deuda-iteracion-B` (sin PR a `main`) |
| Commits | `af7ca23` … `ad66c99` |
| Estado | **Implementado en rama** — QA técnico automatizado OK. Falta revisión interna y validación con Julia. |

> Usa **datos oficiales publicados por SHCP** (los mismos de B01). La mediana nacional la calcula el prototipo y se marca así.

---

## 1. Problema que atiende

Víctor propuso comparar a Campeche con otras entidades para interpretar sus indicadores en términos relativos. El prompt exige comparar **solo cuando periodo y definición sean idénticos**, usar fuente oficial, no fabricar rankings y no calificar automáticamente como "mejor" o "peor".

## 2. Situación antes del cambio

- B01 ya cargó los archivos oficiales de SHCP de 1T y 2T 2026 con las 31 entidades medidas (Tlaxcala no se mide por no tener financiamientos inscritos).
- El mock de Víctor recalcula el nivel de las otras entidades con la regla; aquí **no** se hace: solo se muestra lo publicado.

## 3. Qué se añadió

### Pestaña "Comparativo entre estados" (en Sistema de Alertas)
- Usa el mismo selector de medición que la pestaña de Campeche. **3T 2026 · no publicado** muestra el aviso y nada más.
- Aviso de comparabilidad: todas las entidades vienen del mismo archivo de SHCP (misma definición y corte); no se mezclan trimestres.
- **Selector de entidades:**
  - Hasta 5 entidades, con selección inicial de vecinos regionales (Yucatán, Quintana Roo, Tabasco) etiquetada "cámbiala".
  - Tlaxcala aparece como "no medida" y deshabilitada.
- **Una gráfica por indicador**, cada una con su propia escala (sin doble eje):
  - Franja de puntos con las 31 entidades: Campeche en guinda, las seleccionadas en verde con su nombre, el resto en gris.
  - Línea de la mediana nacional y línea del cero cuando hay valores negativos.
  - Tooltip por punto, también con teclado.
- **Explicación relativa neutra** por entidad, por ejemplo:
  > "Campeche: 20.0 %, por debajo de la mediana nacional (37.0 %). De 31 entidades, 7 con valor menor y 23 con valor mayor; lugar 8 de 31 ordenando de menor a mayor."
- Cada gráfica tiene **vista de tabla** (las 31 entidades ordenadas, Tlaxcala "sin dato", selección marcada y mediana como fila final), **descarga PNG/SVG**, ficha técnica (ⓘ) y **Agregar al reporte**.

### Bloque reportable "Comparativo estatal · Indicador N"
- Se arma con la selección de entidades del momento. El reporte ejecutivo lo muestra con gráfica y tabla, y lo exporta a PDF y Excel.
- Notas: explicación de cada entidad, aclaración de que el orden no implica calificación, fuente oficial y mediana calculada por el prototipo.

### Ajustes transversales
- **Pie de las gráficas según el origen:** las de SHCP dicen "Dato oficial publicado · Fuente: SHCP…", y las demás conservan "Demostración · datos no oficiales". Antes todas decían demostración.
- Los tooltips ya no salen en las imágenes exportadas.
- El pie del documento PDF ya no afirma "cifras de demostración" en todos los casos; el origen se indica en las advertencias.
- En el PDF, las tablas largas pueden partirse entre páginas (antes dejaban la primera página vacía).

## 4. Lectura rápida · 2T 2026 (SHCP)

| Indicador | Campeche | Mediana nacional | Lugar (menor a mayor) |
|---|---|---|---|
| 1 · DyO / ILD | 20.0 % | 37.0 % | 8 de 31 |
| 2 · SDyPI / ILD | 2.7 % | 3.9 % | 7 de 31 |
| 3 · OCPyPC / IT | −29.6 % | −6.0 % | 1 de 31 |

El orden solo describe la posición del valor; la interpretación depende del indicador (en el 3, un valor negativo indica que el efectivo supera las obligaciones de corto plazo).

## 5. Archivos

| Archivo | Cambio |
|---|---|
| `src/data/sda/comparativo.ts` (+ prueba) | **Nuevo.** Orden, mediana, posición con empates, comparabilidad, explicación neutra e id del bloque con la selección. |
| `src/components/charts/DotStripChart.tsx` | **Nuevo.** Franja de puntos con etiquetas en carriles y tooltip. |
| `src/pages/alertas/ComparativoEstatal.tsx` | **Nuevo.** Pestaña del comparativo. |
| `src/pages/SistemaAlertas.tsx` | Pestañas "Campeche" y "Comparativo entre estados". |
| `src/data/reportes/bloques.ts` (+ prueba) | Bloques comparativos por indicador. |
| `src/components/reportes/GraficaDeBloque.tsx` | Gráfica y leyenda del comparativo en el reporte. |
| `src/components/charts/ChartFrame.tsx` | Origen de los datos en el pie (demo u oficial). |
| `src/components/charts/HBarChart.tsx`, `DotStripChart.tsx` | Tooltip excluido de la exportación. |
| `src/pages/reportes/ReporteEjecutivo.tsx`, `src/components/reportes/DocumentoImprimible.tsx` | Gráfica en bloques comparativos, paginación y pie del documento. |

## 6. Pruebas y verificación

| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 76 de 76 pasan |
| `npm run build` | OK |
| Prueba automatizada en navegador | Pestaña, cambio de selección, Tlaxcala deshabilitada, tooltip "Nuevo León: 91.0 %", descarga PNG, agregar al reporte, 1T y 3T, PDF del reporte; sin errores en consola |

**Casos cubiertos por pruebas:**
- 31 entidades con dato y Tlaxcala sin dato (no cero).
- Orden de menor a mayor y estable ante empates (Guerrero e Hidalgo, 8.3 %).
- Mediana correcta con número par e impar de valores.
- Posición: los empates comparten lugar.
- Explicación sin "mejor" ni "peor"; entidad sin dato.
- Solo son comparables mediciones del mismo archivo; un trimestre sin publicar no lo es.
- Id del bloque: conserva indicador y selección y descarta entidades desconocidas.
- Bloque: 32 filas (31 + Tlaxcala), selección marcada y mediana como total.

## 7. Cómo verlo en local

```bash
npm install
npm run dev
```

Abre http://localhost:5173/#/alertas y elige la pestaña **Comparativo entre estados**.

### Demo en 5 pasos
1. En **Sistema de Alertas → Comparativo entre estados**, revisa el indicador 1: Campeche (guinda), los vecinos (verde) y la mediana.
2. Agrega **Nuevo León** y quita **Tabasco**; Tlaxcala aparece deshabilitada.
3. Pasa el cursor sobre cualquier punto gris para ver la entidad.
4. Cambia a **Tabla** y luego descarga el **PNG**.
5. Pulsa **Agregar al reporte** y abre **Para reporte**: el comparativo sale con gráfica, tabla y fuente oficial.

## 8. Pendientes de validación (Julia)

1. ¿Qué entidades de referencia quiere ver por defecto (región, tamaño de deuda, calificación)?
2. ¿La mediana nacional es la referencia adecuada, o prefiere promedio o cuartiles?
3. ¿Le sirve la posición "lugar N de 31", o prefiere omitirla?
4. ¿Hace falta incorporar más mediciones (Cuenta Pública 2025, 2025 trimestral) para ver tendencias?

## 9. Fuera de alcance de B02

- Series históricas por entidad (requiere descargar más mediciones).
- Comparativos con datos no publicados por SHCP (por ejemplo, tasas de los créditos de otras entidades, que vienen del Registro Público Único).
