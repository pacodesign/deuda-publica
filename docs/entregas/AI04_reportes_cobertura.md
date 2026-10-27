# AI04 · Reportes: catálogo, verificación y matriz de cobertura

**Estado:** implementado en rama `feat/deuda-reportes` (creada desde `feat/deuda-exploracion`). QA técnico automatizado OK; **falta revisión interna y contraste con SAFIN**.
**Fecha:** 2026-10-27 · **Commit:** `fa333bb`

## 1. Inventario (primer paso)

**Generadores en el repositorio**

| Reporte | Ruta | Generador | Exportación |
|---|---|---|---|
| Formato 02 · Estado de la deuda pública | `/reportes/formato-02` | `src/data/reportes/formato02.ts` → `Formato02Vista` | PDF (impresión) · Excel con fórmulas (`construirLibroFormato02`) |
| Formato 01 · Registro de deuda | `/reportes/formato-01` | `src/data/reportes/formato01.ts` | PDF · Excel (`construirLibroFormato01`) |
| Reporte ejecutivo | `/reportes/ejecutivo` | selección de bloques (`bloques.ts`) | PDF · Excel con imágenes de gráficas |
| Vistas por sección (15 bloques) | `/reportes/seccion/:id` | `construirBloque` | PDF · Excel |

**Documentos de SAFIN contrastados.** El libro `05 Reporte 2T2026 General_Resolución trimestral y anual.xlsm` está en *Archivos deuda pública*, fuera del repositorio. De él **solo se leyeron nombres de hojas, encabezados y etiquetas**, ninguna cifra. Contiene estas hojas de formato: `Formato 01`, `Formato 02`, `Banobras 01`, `CACECAM 01`–`04`, `Transp 01`–`04`, `LDF.- F2`, `LDF.- F3`, `LDF.- F2 CP` y `LDF.- F3 CP`.

**Sobre los "cuatro reportes institucionales" de la revisión interna:** el repositorio no registra cuáles son. La única mención documentada es el *formato 02 de disciplina financiera* (Geovanni, 13 oct). La matriz lista todos los formatos del libro de SAFIN y marca cuáles mencionaron los usuarios. **Falta confirmar con la revisión cuáles son los cuatro.**

## 2. Matriz de cobertura

| Reporte mencionado por usuarios | Reporte implementado | Formato / documento fuente | Datos disponibles | Datos o validaciones faltantes |
|---|---|---|---|---|
| **Formato 02** "de disciplina financiera" (Geovanni, 13 oct) | **Sí** · estructura fiel a la hoja interna | Hoja `Formato 02`: "Estado de la deuda pública a cargo del Poder Ejecutivo… movimientos del 01 de enero al…" | Saldo al 31-dic anterior y al corte por crédito; endeudamiento, desendeudamiento e intereses acumulados; clasificación; bonos cupón cero aparte con conciliación; apartado municipal (simulado) | ¿Es esta hoja o el **LDF F2**? · descuentos y revaluaciones sin fuente · cotejo de cifras · imagen y firmantes |
| Por confirmar (A04 dejó abierta su periodicidad y columnas) | **Sí, pero preliminar**: no corresponde al de SAFIN | Hoja `Formato 01`: "Saldos de deuda inscrita en el Registro de Obligaciones y Empréstitos… al cierre del trimestre" | Acreedor, importe original, saldo al corte, capital del periodo. En el modelo (aún no en el formato): tasa y sobretasa, fechas, intereses | Columnas de SAFIN: deudor, n.º de crédito, tasa, sobretasa, tasa fija, suscripción, plazo, vencimiento, amortizaciones reales (capital e intereses), **afectación**, **registro SHCP**, % de afectación · periodicidad trimestral |
| Posible ("disciplina financiera") | **No** | Hojas `LDF.- F2` y `LDF.- F2 CP`: "Informe analítico de la deuda pública y otros pasivos – LDF" | Saldo inicial, disposiciones, amortizaciones, saldo final, intereses (mismo modelo que el F02) | Corto/largo plazo, títulos y valores, arrendamientos, otros pasivos; comisiones; revaluaciones y reclasificaciones |
| Sin mención | **No** | Hojas `LDF.- F3` y `LDF.- F3 CP`: obligaciones diferentes de financiamiento (APP) | Ninguno | El prototipo no tiene APP |
| Sin mención | **No** | Hojas `CACECAM 01`–`04`: obligaciones pagadas o garantizadas con fondos federales (LGCG) | Saldo al 31-dic anterior, amortizaciones | Fondo federal y % de garantía; PIB estatal; ingresos propios devengados |
| Sin mención | **No** | Hojas `Transp 01`–`04`: informe trimestral (endeudamiento neto, intereses, coberturas, informe de deuda) | Disposiciones, amortizaciones e intereses pagados por crédito | Intereses devengados; coberturas (strike, vigencia, calificación); n.º de contrato y registro reales |
| Sin mención | **No** | Hoja `Banobras 01`: saldo con el sistema bancario nacional | Saldo, contratación, plazo restante, tasa | Monto pendiente de desembolso; fuente de pago y garantía; calificación; cobertura |
| **Reportes ejecutivos** sin rehacerlos en Excel (Geovanni, 13 oct) | **Sí** · propio del prototipo | Sin formato oficial | Todas las secciones reportables, cada una con su periodo | Plantilla final, imagen y firmantes autorizados |

La misma matriz vive en el código, en `src/data/reportes/catalogo.ts`. Es la fuente del catálogo en pantalla y la cubren pruebas (`catalogo.test.ts`).

## 3. Cambios de experiencia

| Requerimiento | Implementación |
|---|---|
| Acceso destacado | Botón **Reportes** persistente en la barra (AI01). En el menú, grupo Reportes con **Catálogo**, **Formato 02**, **Formato 01 · preliminar** y **Reporte ejecutivo**. En Inicio, nivel "Consultar y reportar" |
| Institucionales vs ejecutivos | Catálogo en dos secciones. Cada reporte es una ficha con formato, periodicidad, unidades, documento de referencia, exportaciones, estado y pendientes |
| Acceso directo a cada formato | Botón "Previsualizar <formato>" en la ficha y entrada propia en el menú. Las 15 secciones exportables, con enlace directo y el periodo actual |
| Previsualización fiel a lo implementado | Sin cambios en las tablas: el F02 conserva su estructura y el F01 se muestra tal como está, pero **etiquetado como preliminar** |
| Corte, periodo, unidades, fuente y validación visibles | **Ficha del formato** sobre la vista previa: periodo, fecha de corte, unidades, documento de referencia y estado de validación. El documento PDF/Excel ya llevaba periodo, corte, fuente, estado y advertencias |
| PDF y Excel cuando existan | Formatos 01 y 02, ejecutivo y secciones: PDF y Excel (sin cambios en los generadores). Los formatos no implementados **no muestran botón** de previsualizar ni de exportar |
| Plantillas y firmas | Sin cambios: plantilla institucional, espacios de logotipo y firmantes configurables "pendientes de autorización" |
| Formatos pendientes sin presentarlos como completos | Sección "Formatos identificados en los archivos de SAFIN · pendientes de definición", con la etiqueta "no implementado" y sus datos disponibles y faltantes |

**Estados que se distinguen** (con etiqueta, icono y texto):
- *Estructura del documento de SAFIN*: Formato 02.
- *Estructura preliminar · no corresponde al formato de SAFIN*: Formato 01.
- *Reporte del prototipo · sin formato oficial*: ejecutivo.
- *Pendiente de definición · no implementado*: los demás.

Todos llevan además "Borrador · no validado por SAFIN".

**Formato 01:** aviso de advertencia en pantalla, título "(estructura preliminar)" y una advertencia en el PDF y en la portada del Excel. El nombre del archivo dice "estructura-preliminar".

**No se tocó:** fórmulas, generadores F01/F02, libros de Excel, la lógica de selección del reporte ejecutivo ni la plantilla de firmas.

## 4. Pruebas

- `npm test`: **158/158**. Las 3 nuevas, en `catalogo.test.ts`, comprueban:
  - Solo lo implementado tiene ruta y exportación.
  - Cada formato institucional cita su hoja de SAFIN y el ejecutivo no se presenta como oficial.
  - El F01 es preliminar y nombra sus faltantes, y todo lo pendiente dice qué falta.
  - El mapa de navegación prueba los destinos de Formato 01 y Formato 02.
- `npm run build`: OK.
- **Criterio de aceptación** en navegador (Playwright):
  - Inicio (2T 2026) → **Reportes** (barra) → **Previsualizar Formato 02**: 2 clics. Se ven la ficha (Segundo trimestre 2026 · cierre de junio de 2026 · pesos MXN · hoja "Formato 02" · borrador) y las etiquetas. Se descarga `formato-02-estado-de-la-deuda-publica-segundo-trimestre-2026.xlsx`.
  - Inicio → menú **Formato 01 · preliminar**: 1 clic. Se ven el aviso de estructura preliminar y el Excel `formato-01-registro-de-deuda-estructura-preliminar-….xlsx`.
- 360 px: sin desborde en catálogo, formatos y ejecutivo. El Tag del design system ahora pasa a varias líneas en compact.

## 5. Pendientes por formato

| Formato | Pendiente | Con quién |
|---|---|---|
| Lista de reportes | Confirmar cuáles son los **cuatro reportes institucionales** de la revisión interna | Revisión interna / Geovanni |
| Formato 02 | Hoja interna vs **LDF F2**; fuente de descuentos y revaluaciones; tratamiento de bonos cupón cero; cotejo de cifras; imagen y firmantes | Geovanni, SAFIN |
| Formato 01 | Definir si se reconstruye con la estructura de SAFIN (trimestral, 17 columnas). Requiere afectación y su %, registro SHCP y n.º de crédito reales | Geovanni, SAFIN |
| LDF F2 | Decidir si se implementa. Faltan clasificación por plazo y tipo, comisiones y ajustes | SAFIN |
| LDF F3, CACECAM, Transparencia, Banobras 01 | Confirmar si entran al alcance. Cada uno requiere datos que el prototipo no tiene (ver matriz) | SAFIN |
| Todos | Plantilla final, logotipos, firmantes y flujo de autorización (iteración D) | SAFIN |
