# Entrega A04 · Previsualización y exportación de reportes (PDF y Excel)

| Campo | Valor |
|---|---|
| Iteración | A — Núcleo operativo validado |
| Prompt | `docs/paquete_estrategia/prompt_A04_reportes_institucionales.md` |
| Fecha | 21 de octubre de 2026 |
| Rama | `feat/deuda-iteracion-A` |
| PR | https://github.com/pacodesign/deuda-publica/pull/1 |
| Commits | `c77f03f` … `807979c` |
| Estado | **Implementado en rama** — QA técnico automatizado OK. Falta revisión interna y validación con SAFIN. **Ninguna salida es oficial: todas dicen BORRADOR.** |

> Todas las cifras son **DEMOSTRACIÓN · datos no oficiales**. La identidad, la plantilla final y las firmas las valida SAFIN.

---

## 1. Problema que atiende

Geovanni necesita sacar reportes ejecutivos e institucionales (en particular el formato 02) sin rehacerlos en Excel, con las mismas cifras que ve en la plataforma. El prototipo solo tenía una vista previa marcada "No exportable", con su propio selector de periodo, y un Formato 02 que no se parecía al real y sumaba capital e intereses como "servicio de la deuda".

## 2. Situación antes del cambio (auditoría)

- Catálogo con "Formato 02 · Disciplina Financiera" y "Formato 01 · Registro de deuda".
- Selector de periodo y de corte propios, sin conexión con el resto de la plataforma.
- Vista previa sin PDF ni Excel.
- Formato 02 con tres tarjetas, una de "Servicio de la deuda" (capital + intereses), y una tabla por tipo de acreedor; sin saldo del año anterior ni desglose por crédito.
- La selección "Para reporte" de A02 no tenía dónde usarse.

**Formato de referencia:** en `05 Reporte 2T2026 General_Resolución trimestral y anual.xlsm` hay dos hojas candidatas: "Formato 02" (interna de SAFIN) y "LDF.- F2" (formato oficial de la Ley de Disciplina Financiera). Se eligió la **interna**: es la que se nombró, desglosa por crédito y tiene el apartado municipal que pide el prompt. Solo se leyó su estructura (encabezados y etiquetas), no sus cifras.

## 3. Qué se añadió

### Módulo transversal de reportes
- **Una sola fuente de datos por reporte.** Pantalla, PDF y Excel leen el mismo objeto, así las cifras son iguales por construcción. Las pruebas comparan el modelo contra las celdas del Excel generado.
- **Usa el periodo compartido** de la plataforma.
- **PDF:** botón "Imprimir / guardar PDF" con estilos de impresión. Se ocultan menú, encabezado y controles, y la marca de agua se repite en cada página.
- **Excel:** con `exceljs`, que solo se carga al descargar. Lleva una hoja de **Portada** (BORRADOR, título, periodo, corte, fecha, fuente, estado de validación y advertencias) y una hoja por contenido. Los importes son **números reales** con formato de miles, no texto.

### Documento imprimible (todas las salidas)
- Encabezado en texto: Gobierno del Estado de Campeche · Secretaría de Administración y Finanzas · Tesorería.
- Recuadro **"Imagen institucional pendiente de autorización"**, sin logos.
- Etiqueta **BORRADOR** y marca de agua **BORRADOR · NO OFICIAL**.
- Metadatos: periodo, corte de saldos, fecha de generación, estado de validación y fuente.
- Advertencias: datos de demostración y periodo parcial cuando aplica.
- Firmantes elegibles, cada uno con **"Firma pendiente de autorización"**.
- Pie: "no es un documento oficial ni sustituye la información validada por SAFIN".

### Reporte ejecutivo (`/reportes/ejecutivo`)
- Toma lo que se agregó con **"Agregar al reporte"** en Composición. El contador **"Para reporte: N"** del encabezado lleva aquí.
- Cada elemento conserva su periodo. Se puede **subir, bajar o quitar**, y elegir **gráfica y tabla, solo gráfica o solo tabla**.
- Se pueden agregar bloques para el periodo seleccionado: **Resumen del periodo** (saldo, amortizaciones e intereses por separado), participación por tipo de banca, por tipo de financiamiento, por acreedor y crédito, y saldo contra diciembre anterior.
- Si se combinan periodos distintos o parciales, se advierte en el documento.

### Formato 02 · Estado de la deuda pública (`/reportes/formato-02`)
Replica la estructura de la hoja interna:

| Columnas |
|---|
| Acreedor · No. de crédito · Clave RPU · **Monto al 31 dic anterior** · Endeudamiento · **Desendeudamiento** · Descuentos · Revaluaciones · **Intereses pagados** · **Saldo al corte** · Vencimiento · Dif. conciliación |

- **Filas:** consolidado; deuda directa por banca comercial y banca de desarrollo (corto y largo plazo, **un renglón por crédito**, con totales); bonos cupón cero; administración paraestatal; deuda indirecta; **deuda de los ayuntamientos**.
- **Flujos acumulados** de enero al corte, como indica la nota del formato real; saldos al 31 de diciembre anterior y al corte.
- **Trimestral:** si el periodo elegido es otro, se usa el trimestre que lo contiene y se avisa. El trimestre en curso se genera al último cierre y marcado como parcial.
- **Bonos cupón cero** en sección propia, **fuera del consolidado** (nota 3 del formato real), con un bloque de **conciliación** que explica la diferencia con el saldo total de la plataforma.
- **Sin columna de servicio de la deuda:** amortizaciones e intereses van por separado.
- **Lo que no tiene fuente no se presenta como cero:** descuentos y revaluaciones dicen "Sin dato"; paraestatal y deuda indirecta, "Sin información en el prototipo"; el apartado municipal, **"Pendiente de carga · se alimentará con el flujo de captura municipal (iteración C)"**, sin inventar municipios.
- **Dif. conciliación por crédito:** saldo al corte − (saldo anterior + endeudamiento − desendeudamiento). Muestra diferencias de centavos por redondeo en los datos de ejemplo, igual que la nota del archivo real sobre APICAM.
- PDF en **carta horizontal**, con la tabla compactada para que quepan las 12 columnas.

### Formato 01 · Registro de deuda
- Mismo contenido que antes, ahora con periodo compartido, documento imprimible, PDF y Excel.

### Cambios relacionados
- El catálogo de reportes suma "Reporte ejecutivo" y actualiza la descripción del Formato 02.
- La pantalla Composición usa los mismos bloques que el reporte ejecutivo: gráfica, tabla y Excel salen de la misma fuente.
- Se eliminó el generador anterior (`reportPreview.ts`), que calculaba el "servicio de la deuda".

## 4. Cifras de referencia (Q2 2026, datos de demostración)

| Concepto | Importe |
|---|---|
| Consolidado del Formato 02 al 30 jun 2026 | $839,170,753.65 |
| Bonos cupón cero (fuera del consolidado) | $350,000,000.00 |
| Saldo total en la plataforma | $1,189,170,753.65 |
| Desendeudamiento acumulado ene–jun 2026 | $165,651,468.51 |
| Intereses pagados acumulados ene–jun 2026 | $38,886,991.17 |

## 5. Archivos

| Archivo | Cambio |
|---|---|
| `src/data/reportes/formato02.ts` (+ prueba) | **Nuevo.** Modelo del Formato 02. |
| `src/data/reportes/formato01.ts` | **Nuevo.** Modelo del Formato 01 por periodo. |
| `src/data/reportes/bloques.ts` (+ prueba) | **Nuevo.** Bloques reportables (tabla única por gráfica). |
| `src/utils/excel.ts` (+ prueba) | **Nuevo.** Libros de Excel: portada, bloques, Formato 02 y Formato 01. |
| `src/components/reportes/DocumentoImprimible.tsx` | **Nuevo.** Hoja institucional en BORRADOR. |
| `src/components/reportes/Formato02Vista.tsx` | **Nuevo.** Tabla del Formato 02. |
| `src/components/reportes/GraficaDeBloque.tsx`, `TablaBloqueVista.tsx`, `AccionesReporte.tsx` | **Nuevos.** Gráficas y tablas compartidas, botones PDF/Excel. |
| `src/pages/reportes/ReporteEjecutivo.tsx` | **Nuevo.** Reporte ejecutivo. |
| `src/pages/reportes/DetalleReporte.tsx` | Reescrito para Formato 01 y 02. |
| `src/pages/Composicion.tsx` | Usa los bloques compartidos. |
| `src/context/AppStateContext.tsx` | Quitar, reordenar y vista por elemento del reporte. |
| `src/index.css`, `AppLayout.tsx`, `Sidebar.tsx`, `Header.tsx` | Estilos de impresión. |
| `src/data/reportes.ts`, `App.tsx`, `routeTitles.ts` | Catálogo y rutas. |
| `src/data/reportPreview.ts` | **Eliminado.** |
| `package.json` | Dependencia `exceljs`. |

## 6. Pruebas y verificación

| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 55 de 55 pasan |
| `npm run build` | OK (`exceljs` en un archivo aparte que se carga al descargar) |
| Prueba automatizada en navegador | Formato 02 Q2 2026: Excel descargado y PDF horizontal de 3 páginas. Reporte ejecutivo: agregar desde Composición, agregar resumen, reordenar, cambiar vista, Excel y PDF de 3 páginas. Sin errores en consola |
| Revisión visual de PDF | Formato 02 Q2 y Q3 2026 (con aviso de parcial), reporte ejecutivo |

**Casos cubiertos por pruebas:**
- Formato 02: conciliación por crédito (± centavos, reportados), flujos acumulados enero–corte iguales a la suma de pagos, bonos cupón cero fuera del consolidado con diferencia explicada, sin columna de servicio de la deuda, descuentos y revaluaciones sin dato, trimestre en curso parcial, periodo mensual ajustado a su trimestre, 2024 sin saldo a diciembre 2023, periodo sin cortes, apartado municipal pendiente.
- Excel = modelo: portada BORRADOR; cada fila de cada bloque igual al modelo y con importes numéricos; cada crédito y el consolidado del Formato 02 iguales al modelo; totales del Formato 01.
- Bloques: se construyen para un periodo con datos; los totales de composición son el saldo total; null sin corte o sin comparativo; nota en periodo parcial.

## 7. Cómo verlo en local

```bash
npm install
npm run dev
```

| Caso | Enlace |
|---|---|
| Formato 02, trimestre cerrado | http://localhost:5173/#/reportes/formato-02?periodo=2026-Q2 |
| Formato 02, trimestre en curso | http://localhost:5173/#/reportes/formato-02?periodo=2026-Q3 |
| Formato 02, 2024 sin saldo anterior | http://localhost:5173/#/reportes/formato-02?periodo=2024-Q2 |
| Formato 01 | http://localhost:5173/#/reportes/formato-01?periodo=2026-08 |
| Reporte ejecutivo | http://localhost:5173/#/reportes/ejecutivo |

### Demo en 5 pasos
1. En **Composición**, pulsa **Agregar al reporte** en dos gráficas.
2. Pulsa **"Para reporte: 2"** en el encabezado; agrega **Resumen del periodo**, súbelo al primer lugar y cambia una gráfica a **Solo tabla**.
3. Pulsa **Imprimir / guardar PDF**: el documento sale con encabezado, BORRADOR y marca de agua, sin menú.
4. Pulsa **Descargar Excel**: portada + una hoja por elemento, con importes numéricos.
5. Abre **Reportes → Formato 02**, elige el tercer trimestre 2026: aviso de parcial, bonos cupón cero fuera del consolidado y conciliación al final.

## 8. Pendientes de validación con SAFIN

1. ¿El "formato 02" que usan es la hoja interna o el **LDF Formato 2**? Se puede agregar el segundo sobre el mismo modelo.
2. ¿Los bonos cupón cero deben excluirse del consolidado (como dice la nota 3) también en el resto de la plataforma?
3. Imagen institucional autorizada, encabezados exactos y lista de firmantes con cargos.
4. Columnas de **descuentos** y **revaluaciones**: ¿de dónde se obtienen?
5. Estructura del apartado municipal (se definirá con C01/C02).
6. ¿Formato 01 debe ser mensual o trimestral, y qué columnas lleva?

## 9. Fuera de alcance de A04

- Aprobación y firma electrónica (requiere flujo de autorización; iteración D).
- LDF Formato 2 oficial y otros formatos del archivo trimestral (Formato 01 real, CACECAM, transparencia).
- Guardar reportes armados entre sesiones: la selección vive mientras la sesión está abierta.

---

## Anexo · 22 oct 2026 · Plantillas institucionales y exportación por sección

| Campo | Valor |
|---|---|
| Solicitud | PDF y Excel desde cada sección reportable; reporte ejecutivo y Formato 02 completos; plantillas con encabezados Gobierno del Estado / SAFIN, logotipos, notas y firmantes configurables; Excel verificable; todo BORRADOR / NO OFICIAL |
| Rama | `feat/deuda-iteracion-C` (rama actual; hereda A y B) |
| Commits | `777e473` … `3ad8222` |
| Estado | Implementado en rama · QA técnico automatizado OK · pendiente de validar con SAFIN |

### Qué cambió
- **PDF / Excel desde cada sección reportable:** cada gráfica de Composición (barras y donas), Costo financiero, Sistema de Alertas (indicadores y comparativo), Proyección y Resumen tiene el botón **"PDF / Excel"**. Abre una **vista previa institucional** de esa sección con su periodo; se puede elegir gráfica y tabla, solo gráfica o solo tabla, y configurar firmantes.
- **Reporte ejecutivo:** sigue permitiendo seleccionar y ordenar elementos (incluidas las donas de A02) y ahora usa la misma plantilla y el mismo armado de secciones que la vista por sección.
- **Formato 02:** conserva la estructura revisada (saldo al 31 de diciembre anterior, saldo al corte, amortizaciones e intereses separados, desglose por crédito y clasificación de deuda) y suma notas metodológicas, conciliación y firmantes configurables.
- **Plantilla institucional** (PDF y Excel):
  - Encabezado **Gobierno del Estado de Campeche** / **Secretaría de Administración y Finanzas (SAFIN)**.
  - **Dos espacios para logotipos** ("pendiente de autorización"); no se dibuja ni se inventa ningún logotipo.
  - Periodo, **fecha de corte**, fecha de generación, **fuente** y estado de validación.
  - **Notas metodológicas** base (saldos contra flujos, periodos parciales, unidades y redondeo, origen de los datos) más las de cada reporte.
  - **Firmantes configurables:** cargo, nombre opcional, incluir y orden; se guardan en el navegador y aplican a todos los reportes. Sin nombre aparece "Nombre pendiente de autorización"; la firma siempre es "Firma pendiente de autorización".
  - **BORRADOR / NO OFICIAL** en la etiqueta, la marca de agua, el pie de cada página y la portada del Excel.
- **PDF listo para imprimir:** tamaño carta (horizontal en el Formato 02), márgenes, **pie de página con leyenda y "Página N de M"**, encabezados de tabla repetidos en cada página, títulos que no quedan huérfanos y gráficas que no se parten.
- **Excel verificable y editable:**
  - Encabezado institucional en cada hoja y portada con logotipos pendientes, notas y firmantes.
  - Cifras como números con formato.
  - **Totales como fórmulas `SUM`** (en tablas jerárquicas solo suman las filas principales, no los créditos detallados).
  - En el Formato 02: **Dif. conciliación por crédito** (`K−(E+F−G)`), **totales por sección**, **consolidado** (suma de secciones que se consolidan, sin bonos cupón cero) y **diferencia contra la plataforma** como fórmulas.
  - Cada fórmula guarda el resultado calculado por la plataforma y el libro se **recalcula al abrir**.
  - Gráficas insertadas como imagen bajo su tabla.

### Coincidencia pantalla = archivos
La vista previa, el PDF y el Excel leen el mismo modelo (`construirBloque`, `generarFormato02Institucional`) y los mismos metadatos (`metadatosDeSecciones`). Las pruebas comparan fila por fila el modelo contra las celdas del Excel, incluidos los resultados de las fórmulas.

### Archivos
| Archivo | Cambio |
|---|---|
| `src/data/reportes/plantilla.ts` (+ prueba) | **Nuevo.** Encabezados, leyenda, espacios de logotipo, notas metodológicas base y firmantes. |
| `src/components/reportes/EditorFirmantes.tsx` | **Nuevo.** Editor de firmantes. |
| `src/components/reportes/SeccionesReporte.tsx` | **Nuevo.** Secciones del documento, metadatos comunes y captura de gráficas para Excel. |
| `src/pages/reportes/VistaSeccion.tsx` | **Nuevo.** Vista previa y exportación de una sección (`/reportes/seccion/:id?p=periodo`). |
| `src/components/reportes/DocumentoImprimible.tsx` | Plantilla institucional, notas, firmantes y pie con numeración. |
| `src/utils/excel.ts` (+ prueba) | Encabezados por hoja, portada completa, fórmulas verificables y recálculo al abrir. |
| `src/pages/reportes/ReporteEjecutivo.tsx`, `DetalleReporte.tsx` | Plantilla compartida, editor de firmantes y notas. |
| `src/components/charts/ChartFrame.tsx`, `src/pages/SistemaAlertas.tsx` | Botón "PDF / Excel". |
| `src/context/AppStateContext.tsx`, `src/index.css` | Firmantes compartidos; reglas de impresión. |

### Pruebas y verificación
| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 143 de 143 pasan (6 nuevas, 3 actualizadas) |
| `npm run build` | OK |
| Prueba de extremo a extremo en navegador | Dona de tipo de banca → "PDF / Excel" → vista previa; edición de firmantes (nombre, excluir, agregar, reordenar); PDF de 2 páginas con pie y numeración; reporte ejecutivo reordenado (resumen + 2 donas) en PDF y Excel con 2 imágenes; Formato 02 2T 2026 en PDF horizontal de 3 páginas y Excel con 32 fórmulas; sin errores en consola |

**Casos cubiertos por pruebas nuevas:** total de bloque como `SUM` solo de filas principales y con el resultado del modelo; en el Formato 02, conciliación por crédito, totales de sección, consolidado (2 secciones, sin bonos cupón cero) y diferencia como fórmulas; portada con logotipos pendientes, notas y firmantes sin firma; firmantes solo incluidos y con cargo, en orden, con nombre pendiente por defecto y sin nombres inventados en la configuración inicial; notas metodológicas sin repetir.

**Limitación conocida:** exceljs no guarda el resultado de las fórmulas que valen 0; por eso el libro está marcado para recalcularse al abrir en Excel o LibreOffice.

### Cómo verlo
1. http://localhost:5173/#/composicion?periodo=2026-08 → **Circular** → **PDF / Excel** en "Participación por tipo de banca".
2. **Reportes → Reporte ejecutivo**: ordena, configura firmantes, PDF y Excel.
3. **Reportes → Formato 02** (2T 2026): PDF horizontal y Excel con fórmulas.

### Pendiente de autorización (SAFIN)
1. Logotipos autorizados del Gobierno del Estado y de SAFIN, y reglas de uso.
2. Firmantes oficiales por reporte (cargo y nombre) y flujo de firma.
3. Plantilla final del Formato 02 y del reporte ejecutivo; notas metodológicas oficiales.
4. Cuándo un documento deja de ser BORRADOR (requiere autorización e identidad; iteración D).
