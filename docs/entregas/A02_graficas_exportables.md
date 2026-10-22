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

---

## Anexo · 22 oct 2026 · Gráficas circulares (dona) en Composición

| Campo | Valor |
|---|---|
| Solicitud | Ajuste a A02: gráficas de pastel/dona interactivas con profundización de acreedor a crédito |
| Rama | `feat/deuda-iteracion-C` (rama actual; hereda A y B) |
| Commits | `acb3132` … `ea0cb7c` |
| Estado | Implementado en rama · QA técnico automatizado OK · pendiente de validar con Geovanni |

### Qué se añadió
- **Selector "Tipo de gráfica: Barras | Circular"** en Composición, para banca y acreedores. Las barras siguen siendo la vista por defecto y alternativa. La elección se recuerda solo en el navegador.
- **Dona por tipo de banca:** saldo insoluto al corte de banca comercial y de desarrollo; saldo y % del total en tooltip y leyenda; total al centro.
- **Dona por acreedor:** un segmento por acreedor con saldo y % del total, y número de créditos en la leyenda.
- **Profundización de acreedor a crédito:** clic en el segmento o en "Ver créditos →" (accesible con teclado) abre la dona de los créditos de ese acreedor, con **% sobre el saldo del acreedor**. "← Todos los acreedores" regresa. Al cambiar de corte se vuelve a la vista general.
- **Créditos liquidados:** aparecen en la leyenda en $0.00 y 0 %, sin dibujar segmento.
- **Exportación:** PNG/SVG de la vista visible (general o desglose); **Agregar al reporte** agrega la variante circular. En el reporte ejecutivo, la dona por acreedor sale con el **desglose de cada acreedor con varios créditos**.
- **Excel del reporte ejecutivo:** cada gráfica visible en la vista previa (circular o de barras) se inserta como **imagen** debajo de su tabla; las cifras siguen en celdas numéricas.
- **Tabla de acreedores:** nueva columna **"% del acreedor"** (pantalla, PDF y Excel).

### Reglas
- Siempre **saldo insoluto al corte** del periodo compartido (último cierre disponible si el periodo es parcial); nunca pagos acumulados.
- **Sin cálculos duplicados:** las donas usan las mismas funciones de composición que las barras (`composicionPorCategoria`, `composicionAcreedorConCreditos`). El % de cada crédito sobre su acreedor se calcula una sola vez en la capa de datos.
- **Sin componentes duplicados:** la dona es una **variante del mismo bloque reportable** (`composicion-banca|dona`, `composicion-acreedor|dona`). Comparte tabla, PDF y Excel con las barras.
- **Color estable por entidad:** paleta categórica de 6 tonos validada (luminosidad, croma, daltonismo, incluido el par que cierra el círculo). Dos tonos quedan bajo 3:1 de contraste, por eso cada dona lleva leyenda con valores y vista de tabla.
- Periodo sin cortes: "Sin información para este periodo". Pie de cada gráfica: "Demostración · datos no oficiales".

### Advertencia de diseño
La guía de visualización desaconseja un pastel de **2 segmentos** (tipo de banca) y las donas para **comparar valores cercanos** (por ejemplo, Banobras 30.8 % contra Santander 26.6 %): las barras se leen con más precisión. Por eso las barras siguen disponibles; conviene validar con Geovanni cuál usar en sus presentaciones.

### Archivos
| Archivo | Cambio |
|---|---|
| `src/components/charts/DonutChart.tsx` | **Nuevo.** Dona con tooltip, leyenda de valores, total al centro y selección para profundizar. |
| `src/components/charts/paleta.ts` | Paleta categórica validada y color estable por entidad. |
| `src/data/composicion.ts` (+ prueba) | % de cada crédito sobre su acreedor. |
| `src/data/reportes/bloques.ts` (+ prueba) | Variante circular de los bloques; columna "% del acreedor". |
| `src/components/reportes/GraficaDeBloque.tsx` | Donas de banca y de acreedores (interactiva y de reporte). |
| `src/pages/Composicion.tsx` | Selector Barras / Circular. |
| `src/utils/excel.ts` (+ prueba), `src/utils/exportarGrafica.ts`, `src/pages/reportes/ReporteEjecutivo.tsx` | Imágenes de gráficas en el Excel del reporte ejecutivo; opciones de captura compartidas. |

### Pruebas y verificación
| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 130 de 130 pasan (9 nuevas) |
| `npm run build` | OK |
| Prueba automatizada en navegador | Cambio a circular; tooltip "Banobras $350,000,000.00 · 30.8 %"; desglose de Banamex (80.2 % + 18.5 % + 1.3 % = 100 %) desde la leyenda y desde clic en el segmento; regreso; PNG del desglose; agregar ambas donas al reporte; periodo sin cortes; PDF de 3 páginas con donas, desglose y tabla; Excel con 1 imagen por bloque; sin errores en consola |

**Casos cubiertos por pruebas nuevas:**
- % de cada crédito sobre su acreedor suma 100 y concilia con el % del total (dos cortes).
- Crédito liquidado: 0 % del acreedor.
- La variante circular usa la misma tabla que las barras, conserva su id y marca el título; el subtítulo de acreedores se ajusta.
- Segmentos conciliados: % del total suma 100; saldos suman el saldo total; % del acreedor suma 100 por acreedor.
- Periodo sin corte: sin bloque.
- Excel: la imagen se inserta bajo la tabla y las cifras siguen siendo numéricas.

### Cómo verlo
http://localhost:5173/#/composicion?periodo=2026-08 → **Tipo de gráfica: Circular** → en "Participación por acreedor y crédito", pulsa **Ver créditos →** de Banamex.

### Pendiente de validar con Geovanni
1. ¿Dona o barras para cada gráfica en sus presentaciones?
2. ¿Le sirve el desglose de créditos con % sobre el acreedor, o prefiere % sobre el total?
