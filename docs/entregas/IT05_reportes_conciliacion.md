# IT05 · Reportes y conciliación institucional (reporte técnico de operación mensual)

3 de noviembre de 2026 · Rama `feat/operacion-mensual-it05`, creada desde `feat/operacion-mensual-it04` (commit `f47d68e3aaf29a5ac30a86c1ef278adaf24f102a`).

**Estado:**
- Implementado en local, sin push.
- 428 pruebas automatizadas (35 nuevas), tipado y build correctos.
- Recorrido verificado en navegador.
- El reporte es **información técnica local del prototipo**, no validada institucionalmente.

> El documento de instrucciones llegó truncado en el criterio CA-14. Se implementó con base en las secciones 1–41 y los criterios CA-01 a CA-13; la sección de entregables quedó fuera del texto recibido.

## A. Diagnóstico

**Punto de partida**
- Rama `feat/operacion-mensual-it04` en `f47d68e`, igual que en GitHub y sin cambios locales.
- Arquitectura confirmada: React 19, TS, Vite, HashRouter, design system M3, Tailwind, Vitest, ExcelJS (carga diferida) y PDF por impresión del navegador.

**Módulo de reportes existente (reutilizado)**
- El catálogo declarativo `catalogo.ts` es la fuente de `REPORTES` y de las rutas.
- `DocumentoImprimible` aporta encabezado, leyenda BORRADOR, marca de agua, notas y pie.
- `AccionesReporte` aporta los botones de PDF y Excel, con los estados de generación y error.
- `utils/excel.ts` aporta `nuevoLibro`, la portada y el encabezado de hoja.
- Formato 02 (`fiel-a-fuente`), Formato 01 (`preliminar`), Ejecutivo (`propio`); LDF F2/F3, CACECAM, Transparencia y Banobras están `no-implementado`.
- Estos reportes usan datos de demostración y **no se modificaron**.

**Documentos disponibles en el entorno**

| Archivo | Uso en IT05 |
|---|---|
| `02 Pagos Maestro Mes a Mes_validacioncaptura 01_repotes mensuales.xlsm` | Lista de hojas y encabezados de «Consulta periodos de pago» y «Actualizar mes a mes» (solo texto, sin cifras) |
| `04 Listado de deuda para autorizar y sea ingresado a la Contabilidad Gubern.xlsx` | Lista de hojas, encabezados de «DEUDA COMERCIAL» y vínculos externos |
| `05 Reporte 2T2026 General….xlsm` | Ya contrastado en AI04 (catálogo); no se releyó |
| `Crédito BX.xlsm` | Verificado en IT02–IT03 |
| `Ingenieria_inversa_..._Fase_1.md`, `Matriz_ingenieria_inversa_….xlsx` | **No encontrados** (P1-08 sigue abierto) |
| `Crédito BBVA.xlsm`, `Crédito Santander.xlsm` | No revisados |

**Hallazgos de las fuentes institucionales**
- **Maestro:** «Consulta periodos de pago» trabaja con «Amortización (Banco)», «Intereses Ordinarios (Banco)», «Saldo Final (Estado)», «Fecha de Pago» e «Identificador» (etiqueta tipo «1ra 107.7MDP»). Consolida importes **del banco**; no contiene los intereses calculados por el Estado.
- **Contabilidad:** «DEUDA COMERCIAL» es una autorización PRE06 «Pagos financieros» con Secuencia, Folio, Beneficiario (banco), Concepto («AMORTIZACIÓN DE CAPITAL E INTERESES ORDINARIO», un solo importe combinado) e Importe. Se alimenta de archivos externos «CR Banobras». No permite separar los intereses.

**Estrategia**
- Un reporte técnico nuevo dentro del módulo existente, que consume solo el repositorio de IT04.
- Un modelo único para pantalla, PDF y Excel.
- Una matriz de correspondencia declarativa.
- Sin tocar los formatos institucionales.

## B. Cambios

**Archivos nuevos**

| Archivo | Contenido |
|---|---|
| `src/data/reportes/operacion/modelo.ts` | `FuenteHistorial` (subconjunto de solo lectura del repositorio), `construirReporteOperacion()`, `ModeloReporteOperacion`, `FilaReporteOperacion`, elegibilidad, consolidado, cobertura, exportabilidad y `metadatosReporte()` |
| `src/data/reportes/operacion/conciliacion.ts` | `MATRIZ_CONCILIACION`: 12 conceptos, con estado de correspondencia y nivel de evidencia |
| `src/pages/reportes/ReporteOperacionMensual.tsx` | Página del reporte: filtros en la URL, cobertura, consolidado, detalle, pendientes, conciliación, acciones y `DocumentoImprimible` |
| Pruebas | `reportes/operacion/operacion.test.ts` (22), `historial/invariantes.test.ts` (9), `pages/reportes/reporteOperacion.test.tsx` (4) |

**Archivos modificados**
- `repositorio.ts`: invariantes semánticas por tipo de evento (P2 heredado).
- `catalogo.ts` (tipo `tecnico` y entrada `operacion-mensual`) y `CatalogoReportes.tsx` (sección «Reportes técnicos del circuito mensual»).
- `App.tsx` y `mapa.ts`: ruta `/reportes/operacion-mensual`, título y migas.
- `utils/excel.ts`: `construirLibroOperacionMensual`, `textoSeguro` y `celdaImporte`.
- Pruebas de catálogo (4 reportes con ruta) y de mapa (20 rutas).

**Sin cambios:** motor, seed, generadores de Formato 01, Formato 02 y bloques ejecutivos, borradores e historial (salvo la validación de eventos).

## C. Reglas implementadas

**Niveles de reportabilidad**

| Nivel | Contenido | Uso en el reporte |
|---|---|---|
| 1 | Previsualización (borradores, cálculo sin guardar) | **Nunca** entra en el reporte |
| 2 | Versión técnica guardada y verificada (IT04) | Única fuente del reporte |
| 3 | Registro institucional | No existe; no hay estados «aprobado», «autorizado» ni «cerrado» |

**Universos**

| Naturaleza | Universo |
|---|---|
| Documental | Identidad documental; universo = hojas del financiamiento en el archivo (120_Primera, 120_Segunda), **confirmado** |
| Operación | Crédito del prototipo; universo = disposiciones del prototipo, **no confirmado** («Universo total pendiente de confirmar», sin porcentaje) |

- Nunca se mezclan naturalezas.
- No se relaciona por nombre, importe ni `creditoId` del seed.

**Política de versiones**
- Por caso se usa una versión: la **última verificable**.
- Con historial incompleto (caso bloqueado por IT04), el caso queda «Bloqueado por integridad» con el texto «Historial incompleto: no es posible determinar con certeza la versión final de este caso.». Sus versiones válidas se listan solo para diagnóstico y se excluyen de los consolidados.
- La elección expresa de otra versión (`?usar=`) se marca en la fila, en las advertencias y en el Excel, y vuelve parcial la exportación. No escribe en el historial.

**Elegibilidad por fila**

| Estado | Condición |
|---|---|
| Elegible para reporte técnico | Cálculo + comparación disponible |
| Elegible parcialmente | Cálculo sin comparación; su importe propio cuenta solo en el subtotal del Estado |
| Bloqueado por integridad | El historial del caso está incompleto |
| Sin versión técnica | No hay versión guardada; en la operación, por el bloqueo del cálculo |

**Fila reportable**
- Identidad, versión (ID, número, fecha local, si es la última), importes en texto decimal (`null` cuando no hay dato, nunca cero), signo y capital del banco.
- `capitalEstadoIndependiente` siempre es `null`.
- Estados, fuentes, regla, evidencia (incluye la posterior), observaciones, huellas, advertencias y bloqueos.

**Consolidado**
- Sumas con `sumaImportes` del motor (decimal exacto).
- Estado: filas con cálculo. Banco y diferencia: solo filas comparables. Capital del banco: separado.
- Alcance: completo, parcial (selección parcial, faltantes o bloqueos), indeterminado (universo no confirmado) o no disponible.
- Nunca suma versiones de un mismo caso, otros meses u otras naturalezas.

**Cobertura**
- Identificadas, calculadas, comparables, pendientes, bloqueadas y con historial incompleto.
- Porcentaje solo con universo confirmado (por ejemplo, «2 de 2 (100 %)»).

**Exportabilidad**
- **Restringida** (sin consolidado ni botones): historial dañado o ilegible, versiones no atribuibles, o ningún registro elegible.
- **Parcial:** documento de trabajo con subtotales parciales.
- **Completa:** universo confirmado y todo comparable. Sigue siendo BORRADOR / NO OFICIAL.

**Advertencias:** BORRADOR / NO OFICIAL, información técnica local, no validado por SAFIN, sin integración contable, referencia documental o demostración, capital sin validación independiente, consolidado parcial, problemas del historial y versiones elegidas.

**Periodos**
- El reporte declara el mes operativo y su criterio: no es el devengo, ni la fecha de pago, ni el mes contable.
- No acumula trimestres ni usa saldos.
- La fecha de generación es local y no es un sello oficial.

**Invariantes de eventos (P2 heredado)**

| Tipo de evento | versionId | versionAnteriorId | tipoObservacion | referencia en texto |
|---|---|---|---|---|
| Versión guardada | obligatorio | nulo | nulo | nulo |
| Nueva versión | obligatorio | obligatorio | nulo | nulo |
| Observación | obligatorio | nulo | obligatorio | opcional |
| Seguimiento sin cálculo | nulo | nulo | obligatorio | opcional |
| Evidencia referenciada | obligatorio | nulo | nulo | nulo |

Los eventos de esquema 1 siguen siendo legibles. No hubo migración y los registros inválidos se conservan.

## D. Interfaz

- **Catálogo:** nueva sección «Reportes técnicos del circuito mensual», con su ficha «Reporte del prototipo · sin formato oficial» y el botón «Abrir reporte técnico». Los demás reportes no cambian.
- **`/reportes/operacion-mensual`:**
  - Filtros: naturaleza, financiamiento o crédito, periodo (solo meses con registros) y disposiciones (casillas). Todos se reflejan en la URL.
  - Estados vacíos: «Selecciona…», «Sin registros disponibles» y «Selecciona el periodo».
  - Avisos de historial no verificable y del nivel de exportación.
  - El contenido se pinta dentro de `DocumentoImprimible`, así pantalla y PDF son el mismo componente, sin firmantes: cobertura, consolidado (con su criterio y la aclaración «una diferencia es aritmética…»), detalle por disposición, pendientes y conciliación institucional (maestro, contabilidad, SAFIN) con la matriz desplegable.
  - **Drill-down:** «Ver detalle de la versión» abre la versión en Operación mensual (`?version=`). Desde el reporte no se edita nada.
- **Excel:** 6 hojas (Portada, Resumen, Detalle por disposición, Cobertura y pendientes, Fuentes y trazabilidad, Matriz de conciliación).
  - Importes numéricos solo si su representación es exacta a centavos; si no, como texto.
  - «No disponible» en lugar de cero.
  - Texto no confiable escapado (`textoSeguro`).
  - Sin fórmulas financieras ni firmantes.

## E. Matriz de correspondencia (resumen)

Distingue cuatro niveles: mapeado en código, confirmado en archivo, validado con usuario y pendiente. **Ninguna** fila está validada con usuarios ni confirmada como correspondencia.

| Concepto | Estado | Nota clave |
|---|---|---|
| Crédito | Provisional | El maestro y la contabilidad identifican al banco, no al crédito |
| Disposición | Pendiente de mapear | «Identificador» del maestro = etiqueta; no se relaciona por texto |
| Periodo operativo | Requiere validación institucional | Mes operativo ≠ fecha de pago ≠ corte trimestral |
| Intereses del Estado | Pendiente de mapear | El maestro no los tiene; calculado ≠ pagado (F02) |
| Intereses del banco | Provisional | «Intereses Ordinarios (Banco)» en libro y maestro; flujo no verificado; en contabilidad van combinados |
| Capital del banco | Provisional | «Amortización (Banco)»; solicitado ≠ contabilizado |
| Diferencia | No aplicable | Control interno; distinta de la «Diferencia de conciliación» del F02 |
| Saldo | Pendiente de mapear | Inicial ≠ final ≠ al corte |
| Fecha de pago, tasa y sobretasa | Pendiente de mapear | Calendario y vigencias pendientes (P1-03, P1-06) |
| Versión técnica | Requiere validación institucional | No equivale a una fila del maestro ni a una autorización PRE06 |

Los formatos 01 y 02 **no se adaptaron**: no hay mapeo confiable (prioridad 3 bloqueada y documentada).

## F. Pruebas

**Automatizadas (Vitest):** 428 ejecutadas · 35 nuevas · 428 aprobadas · 0 fallidas. TypeScript y build correctos.

| Prueba | Cobertura |
|---|---|
| T01 / T08 | Documental sin la operación de bx-120; la operación no tiene versiones (bloqueada) |
| T02 / T20 | Julio: sin registros, consolidado nulo, exportación restringida |
| T03 / T04 | v1 y v2: usa v2 (482,094.00 · +1.74) sin sumar ambas |
| — | Versión elegida: marcada y exportación parcial |
| T05–T07 | v2 dañada y evento inválido: caso bloqueado, sin cifras, sin «última», solo diagnóstico |
| T09 / T10 | Banco inválido: no se guarda ni entra; sin sustitución por datos demo |
| T11–T13 | Diferencias −0.26, 0.00 y +1.78 con su signo |
| T14 | Capital independiente siempre nulo |
| T15–T17 | 489,811.71 · 489,809.93 · +1.78 · 434,750.78 |
| T18 | Segunda sin banco: Estado 2 de 2, banco 1 de 2, «1 de 2 (50 %)» |
| — | Selección parcial de disposiciones: alcance parcial |
| T19 | Operación: sin porcentaje y «Universo total pendiente de confirmar» |
| T21 | Sin saldos en el consolidado |
| T22 | Advertencias por naturaleza |
| — | Versiones no atribuibles: restringida; construir el reporte no escribe en el historial |
| T23 / T27 | Excel releído: resumen y detalle iguales al modelo, −0.26, formato `#,##0.00`, VersionId, BORRADOR |
| T24 | Render: las cifras y advertencias del modelo aparecen en pantalla/PDF; sin firmantes ni «aprobado» |
| T25 | «No disponible» en Excel |
| T26 | `=CMD\|calc` se exporta escapado, sin fórmula |
| T28 | Fallo del constructor rechazado (`AccionesReporte` muestra el error) |
| T29 | Sin conciliación declarada; intereses ≠ pagados |
| T30–T32 | F01 preliminar; LDF F2 no implementado; F02 interno; el técnico es propio |
| P2 | 9 pruebas de invariantes de eventos |

**Navegador (Playwright local, script no versionado; no es una prueba E2E del repositorio)**
- **Datos de partida:** se guardaron v1 de Primera y Segunda y una v2 de Primera (banco 482,094.00) desde Operación mensual.
- **Catálogo → reporte:** consolidado Estado $489,811.71, Banco $489,809.97, Diferencia + $1.74, capital $434,750.78; cobertura «2 de 2 (100 %)»; «Exportación técnica completa».
- **Excel descargado:** 6 hojas, con los mismos importes en el Resumen.
- **Elegir la v1:** $489,809.93 · + $1.78 · exportación parcial. «Atrás» la deshace.
- **Drill-down:** abre la «Versión v2 · solo lectura».
- **Historial dañado** (registro de Segunda): aviso; consolidado «1 de 2»; exportación parcial.
- **Regresión:** Inicio, catálogo, Formato 02, Formato 01, Ejecutivo, Operación mensual e Inteligencia cargan.
- Tablet y móvil sin desbordamiento horizontal; 0 errores de consola.

**Limitaciones**
- La impresión a PDF no se automatizó: es la impresión del navegador sobre el mismo componente que se probó en render.
- No se probó con lector de pantalla.
- No hay E2E versionadas.
- El caso «cálculo sin comparación» se probó en Vitest. En pantalla, los documentales siempre traen el banco del archivo.

## G. Caso documental (prueba del prototipo)

| Caso | Estado | Banco | Diferencia |
|---|---|---|---|
| 120_Primera f158 | 482,095.74 | 482,093.96 | +1.78 |
| 120_Segunda f155 | 7,715.97 | 7,715.97 | 0.00 |
| Consolidado | 489,811.71 | 489,809.93 | +1.78 |
| Capital solicitado por el banco | 434,750.78 (sin validación independiente) | | |

La diferencia es aritmética: no confirma un error del banco, no concilia el capital, no autoriza el pago y no es un registro contable.

## H. Backlog

**Resueltos:** P2 heredado (invariantes de eventos) y la reportabilidad técnica del circuito mensual.

**Nuevos**

| ID | Prioridad | Descripción | Dependencia | Responsable |
|---|---|---|---|---|
| IT05-P1-01 | P1 | Confirmar los cuatro reportes institucionales prioritarios (no identificados en la documentación) | Sesión con usuarios | Geovanni, Julia |
| IT05-P1-02 | P1 | Validar la correspondencia del maestro: hoja ↔ «Identificador», origen de «Intereses/Amortización (Banco)» | Maestro + usuarios | Geovanni |
| IT05-P1-03 | P1 | Separar intereses y capital en la autorización contable (hoy un solo importe por beneficiario) | Contabilidad / CR | Julia |
| IT05-P2-01 | P2 | Adaptar los formatos 01 y 02 a versiones técnicas solo con mapeo validado | IT05-P1-01, P1-02 | Equipo |
| IT05-P3-01 | P3 | La tabla de detalle es ancha en móvil (desplazamiento interno) | — | Equipo |

**Se conservan sin cambios:** P1-01 a P1-08, P1-10, P2-03, P2-05, P2-06, IT04-P1-01 a P1-03, IT04-P2-01/02, IT04-C-01, P3-01 a P3-03, U-01 a U-04.

**Riesgos para IT06**
- Validar la experiencia con usuarios antes de ampliar formatos.
- Persistencia institucional.
- Pruebas E2E versionadas.

## Restricciones respetadas

- Sin segundo motor ni fórmulas nuevas; el reporte consume snapshots.
- Los reportes existentes y sus cifras de demostración no cambiaron.
- No se adaptaron los formatos 01 y 02 ni se construyeron LDF, CACECAM ni otros.
- Sin SIACAM, backend, firmas, aprobaciones ni estados oficiales.
- Ninguna escritura en el historial desde el reporte.
- Sin push, merge ni PR.
