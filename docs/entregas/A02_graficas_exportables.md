# Entrega A02 · Gráficas de composición exportables

| Campo | Valor |
|---|---|
| Iteración | A — Núcleo operativo validado |
| Prompt | `docs/paquete_estrategia/prompt_A02_graficas_exportables.md` |
| Fecha | 21 de octubre de 2026 |
| Rama | `feat/deuda-iteracion-A` |
| PR | https://github.com/pacodesign/deuda-publica/pull/1 |
| Commits | `5760104` … `3f38532` |
| Estado | **Implementado en rama** — QA técnico automatizado OK. Falta revisión interna y validación con Geovanni. **No validado por SAFIN.** |

> Todas las cifras son **DEMOSTRACIÓN · datos no oficiales**. Las imágenes exportadas llevan esa leyenda.

---

## 1. Problema que atiende

Geovanni pidió gráficas de composición (por acreedor, tipo de banca y crédito) que pueda usar en sus presentaciones, con saldo y porcentaje, y una comparación clara del saldo contra el cierre del año anterior. El prototipo solo tenía barras de progreso simples, sin exportación, y la vista por acreedor juntaba en una barra a los acreedores con varios créditos.

## 2. Situación antes del cambio (auditoría)

- Composición: solo barras de progreso (`RankedBarList`) en Inicio e Histórico, sin título exportable, leyenda, tabla alternativa ni descarga.
- Gráficas con Recharts (evolución del saldo, resultados de consulta) sin descarga.
- Existían agrupaciones por tipo de banca, acreedor y crédito; faltaba por **tipo de financiamiento**.
- Banamex (3 créditos), FONREC (2) y PROFISE (2) se veían como una sola barra por acreedor.
- No había comparación de saldo contra diciembre anterior; solo la línea mensual.
- No existía previsualización ejecutiva (es materia de A04).

## 3. Qué se añadió

### Pantalla nueva "Composición" (`/composicion`)
- Entrada en el menú lateral, debajo de Inicio.
- Usa el **mismo periodo compartido** de A01; el saldo se toma del cierre del periodo (o del último cierre disponible, con aviso si es parcial).
- Inicio conserva su resumen y suma el enlace **"Ver composición y exportar"**.

### Cuatro gráficas
| Gráfica | Qué muestra |
|---|---|
| Participación por tipo de banca | Banca comercial vs banca de desarrollo: saldo y % del total. |
| Participación por tipo de financiamiento | Crédito simple vs bono cupón cero: saldo y % del total. |
| Participación por acreedor y crédito | Una barra por acreedor, **dividida en un segmento por crédito**. Color según tipo de banca. Si un crédito está liquidado se indica, p. ej. "2 créditos (1 liquidado)". |
| Saldo a diciembre anterior vs saldo actual | Resumen total (cierre anterior, cierre actual, reducción en pesos y %) y barras pareadas por acreedor con su diferencia. |

### Lo que tiene cada gráfica
- Título, unidades (pesos MXN), corte usado y leyenda cuando hay dos colores.
- **Gráfica / Tabla**: la tabla es la alternativa accesible, con fila de total. En la de acreedores, los créditos aparecen debajo de su acreedor.
- **PNG** y **SVG**: descargan la gráfica (o la tabla, si está activa) con título, corte, leyenda, la marca DEMOSTRACIÓN, la fuente y la fecha de generación. Los botones no salen en la imagen.
- **Agregar al reporte**: guarda la gráfica con su periodo en una selección compartida. El encabezado muestra **"Para reporte: N"**. En A04 esa selección alimenta la previsualización PDF/Excel.
- Tooltip al pasar el cursor o al navegar con teclado (Tab) sobre cada barra o segmento.

### Decisiones de diseño
- **Barras horizontales en lugar de pastel:** con 6 acreedores el pastel se lee mal. Se puede agregar pastel si Geovanni lo pide.
- **Paleta:** guinda `#9F2241` y verde `#0F8A70`, validada con un verificador de paletas (luminosidad, croma, daltonismo y contraste sobre blanco). El resto de la interfaz se mantiene en neutros.
- **Créditos con saldo cero:** aparecen en la tabla como "Liquidado", no se dibujan y no alteran el total.
- **Etiquetas en millones** en las gráficas (`$350.0 M`); la tabla muestra el importe completo.

## 4. Archivos

| Archivo | Cambio |
|---|---|
| `src/data/composicion.ts` | **Nuevo.** Composición por tipo de financiamiento, acreedor con sus créditos y comparativo vs diciembre anterior. |
| `src/data/composicion.test.ts` | **Nuevo.** 8 pruebas. |
| `src/utils/exportarGrafica.ts` (+ prueba) | **Nuevo.** Descarga PNG/SVG con `html-to-image` y nombres de archivo seguros. |
| `src/components/charts/ChartFrame.tsx` | **Nuevo.** Marco común: título, leyenda, tabla, descarga, "Agregar al reporte", pie DEMO. |
| `src/components/charts/HBarChart.tsx` | **Nuevo.** Barras horizontales con segmentos y tooltip. |
| `src/components/charts/paleta.ts` | **Nuevo.** Colores validados. |
| `src/pages/Composicion.tsx` | **Nuevo.** Pantalla con las cuatro gráficas. |
| `src/context/AppStateContext.tsx` | Selección compartida para el reporte. |
| `src/components/layout/Header.tsx` | Contador "Para reporte: N". |
| `src/components/layout/Sidebar.tsx`, `src/App.tsx`, `src/utils/routeTitles.ts`, `src/components/icons.tsx` | Ruta, menú, título e ícono. |
| `src/pages/Inicio.tsx` | Enlace "Ver composición y exportar". |
| `src/utils/format.ts` | Formato en millones para etiquetas. |
| `package.json` | Dependencia `html-to-image`. |

## 5. Pruebas y verificación

| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 30 de 30 pasan |
| `npm run build` (incluye verificación de tipos) | OK |
| Prueba automatizada en navegador | Descarga PNG y SVG, tooltip de un crédito de Banamex, contador "Para reporte: 1", vista de tabla con 13 filas y total, comparativo vacío en junio 2024, sin errores en consola |
| Revisión visual | Pantalla completa, PNG exportado y comparativo |

**Casos cubiertos por pruebas:**
- Porcentajes suman ~100 % y saldos concilian con el total en tres cortes distintos, para banca, acreedor y tipo de financiamiento.
- Banamex conserva sus 3 créditos y su suma.
- La composición por acreedor con créditos concilia con la composición por acreedor existente.
- Crédito con saldo 0: marcado como liquidado, 0 % y sin alterar el total.
- Comparativo: usa diciembre anterior, la diferencia cuadra y la suma por acreedor concilia; sin comparativo en 2024.
- Nombres de archivo de exportación sin acentos ni espacios.

## 6. Cómo verlo en local

```bash
npm install
npm run dev
```

| Caso | Enlace |
|---|---|
| Composición al último corte | http://localhost:5173/#/composicion?periodo=2026-08 |
| Trimestre en curso (aviso de parcial) | http://localhost:5173/#/composicion?periodo=2026-Q3 |
| Sin comparativo (2024) | http://localhost:5173/#/composicion?periodo=2024-06 |

### Demo en 5 pasos
1. Abre **Composición** en el menú lateral.
2. En "Participación por acreedor y crédito", pasa el cursor sobre la barra de **Banamex**: cada segmento muestra su crédito.
3. Cambia a **Tabla**: los créditos aparecen debajo de su acreedor y el total coincide con el saldo insoluto.
4. Pulsa **PNG**: la imagen incluye título, corte, leyenda y la marca DEMOSTRACIÓN, sin botones.
5. Pulsa **Agregar al reporte** en dos gráficas: el encabezado muestra "Para reporte: 2".

## 7. Pendientes de validación con Geovanni

1. ¿Las barras horizontales le sirven para sus presentaciones, o necesita pastel o dona para alguna gráfica?
2. ¿Colorear por tipo de banca en la gráfica de acreedores es útil, o prefiere otro criterio?
3. ¿El comparativo contra **diciembre del año anterior** es la referencia correcta, o también quiere el mismo mes del año anterior?
4. ¿Las etiquetas en millones (`$350.0 M`) son adecuadas para presentación?

## 8. Fuera de alcance de A02

- La selección "Para reporte" se guarda solo durante la sesión; la previsualización y exportación PDF/Excel que la usa se construye en **A04**.
- Las gráficas existentes de evolución del saldo y de resultados de consulta aún no tienen descarga; pueden migrar al mismo marco en A04 si se requieren en el reporte.
