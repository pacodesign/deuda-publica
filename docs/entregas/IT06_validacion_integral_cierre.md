# IT06 · Validación integral y cierre del producto (operación mensual)

**Rama:** `feat/operacion-mensual-it06` (desde `67e64be`, IT05) · **Fecha:** 2026-11-03 · **Responsable:** Paco Reyes
**Alcance:** prototipo local. Esta entrega **no** declara el producto listo para producción, **no** sustituye la validación de usuarios ni el dictamen institucional de SAFIN.

Documento complementario: [`IT06_guiones_sesiones_usuario.md`](IT06_guiones_sesiones_usuario.md) (guiones y plantillas; las sesiones **no se han realizado**).

---

## 1. Fase 0 · Línea base real (antes de cambios)

| Verificación | Resultado real |
|---|---|
| `npx vitest run` sobre `67e64be` | 36 archivos · **428 pruebas aprobadas** · 0 fallidas |
| `npm run build` | Correcto (aviso de tamaño de chunk, preexistente) |
| E2E en navegador | No existían pruebas E2E versionadas |
| Hallazgos heredados de la auditoría IT05 | IT05-AUD-01 (P1), IT05-AUD-02..05 (P2) — ver §2 |

## 2. Correcciones de auditoría IT05

| ID | Prioridad | Hallazgo | Corrección | Evidencia |
|---|---|---|---|---|
| IT05-AUD-01 | P1 | «Intereses Estado» del consolidado sumaba todas las disposiciones calculadas, mientras «Banco» y «Diferencia» solo las comparables: la diferencia mezclaba poblaciones. | `Consolidado.interesesEstadoComparables` (misma población que Banco y Diferencia). Pantalla, PDF y Excel muestran por separado: Estado · todas las calculadas; Estado · comparables; Banco · comparables; Diferencia = Estado comparable − Banco comparable. El criterio impreso declara «X de N». | `operacion.test.ts` (describe «IT06 · IT05-AUD-01»: completo, sin banco, negativo/cero, ninguno comparable, banco inválido, selección parcial + historial dañado, filas Excel); E2E-17, E2E-19, E2E-20b |
| IT05-AUD-02 | P2 | Un mes sin versiones no se podía consultar desde la UI (solo por URL). | Selector Mes/Año en el reporte (ventana 2014–2035, se aplica al elegir ambos) y accesos rápidos «Meses con versiones técnicas». Mes sin versiones: «Sin versión técnica», «Consolidado no disponible», exportación restringida, ningún importe. Mes inválido (`2026-13`) se trata como no seleccionado. | `reporteOperacion.test.tsx` (AUD-02); E2E-16b |
| IT05-AUD-03 | P2 | Riesgo de consolidación transversal (varios créditos) sin universo confirmado. | **Restricción segura:** no se consolida transversalmente. Solo existe una identidad documental (Banamex 120) y ninguna correspondencia confirmada con créditos del maestro; el consolidado es por identidad y la cobertura declara universo confirmado (documental) o pendiente (operación). No se inventa universo. | E2E-21; IT05 §C (cobertura) |
| IT05-AUD-04 | P2 | La navegación desde el reporte documental llevaba a `/deuda/bx-120` (crédito de demostración), presumiendo correspondencia. | Filas documentales: «Ver versión documental» (detalle en línea: versión, regla, huellas, observaciones, evidencia) con la nota «No se enlaza al crédito de demostración: la correspondencia no está confirmada.». Solo las filas de naturaleza *operación* enlazan al crédito del prototipo. `IDENTIDADES_DOCUMENTALES` sin cambios. | `reporteOperacion.test.tsx` (T24, AUD-04); E2E-22 |
| IT05-AUD-05 | P2 | PDF no verificado sobre archivo real. | PDF real generado con el motor de impresión de Chromium (`page.pdf`, `@page` del documento). Defectos encontrados y corregidos: controles de UI impresos (envueltos en `ds-no-print`), título huérfano y filas partidas (`break-after: avoid`, `break-inside: avoid`, `thead` repetido). | E2E-20, E2E-20b; PDF revisados visualmente (completo: carta horizontal 792×612 pt, 6 páginas; parcial: 5 páginas) |

**Defecto adicional encontrado en IT06:** desbordamiento horizontal de 9 px a 768 px en la barra superior (preexistente, también en Inicio). Corrección mínima: la etiqueta «Último corte cargado» se oculta en la barra entre 600 y 899 px; el dato sigue visible en el aviso de periodo del contenido (`shell.module.css`).

No se modificaron `seed.ts`, el motor financiero, las reglas de cálculo ni `IDENTIDADES_DOCUMENTALES`.

## 3. Regresión financiera (Banamex 120, junio 2026)

Datos del caso documental `banamex-120-p04-0814128` (Crédito BX.xlsm, hojas 120_Primera f158 y 120_Segunda f155). El motor **reproduce** el Excel; la comparación Estado − Banco es aritmética y **no** constituye conciliación ni validación.

| Concepto | Excel (referencia) | Motor | Banco (Excel) | Estado − Banco | Prueba |
|---|---|---|---|---|---|
| Primera · intereses | 482,095.74 (O158) | 482,095.74 | 482,093.96 (Z158) | **+1.78** | E2E-05, unit |
| Segunda · intereses | 7,715.97 | 7,715.97 | 7,715.97 | **0.00** (sin afirmar conciliación) | E2E-06, unit |
| Consolidado · intereses | 489,811.71 | 489,811.71 (2 de 2) | 489,809.93 | **+1.78** | E2E-07, E2E-16, E2E-20 |
| Capital (banco) | — | — | 434,750.78 | Sin validación independiente | E2E-07, E2E-16 |

**Fixtures:** los E2E parten de `localStorage` vacío por prueba (contexto aislado de Playwright) y generan versiones a través de la UI (`guardarVersionDocumental`) o, para escenarios parciales, con los módulos reales del motor y del repositorio cargados en el navegador (`e2e/reportes.spec.ts`, `fixtureParcial`). No hay datos financieros inventados: todo importe sale del Excel fuente ya incorporado en IT02–IT03, salvo los importes bancarios de **escenarios controlados** (p. ej. 482,094.00 en E2E-11), etiquetados como tales.

## 4. Matriz de pruebas

### 4.1 Automatizadas (resultado real al cierre)

| Suite | Comando | Resultado |
|---|---|---|
| Unitarias / integración | `npx vitest run` | 36 archivos · **439 aprobadas** · 0 fallidas (428 → 439) |
| Build de producción | `npm run build` | Correcto |
| E2E Playwright (Chromium) | `npm run test:e2e` | 5 archivos · **31 aprobadas** · 0 fallidas |

### 4.2 E2E versionadas (`e2e/`)

| ID | Escenario | Estado |
|---|---|---|
| E2E-01 | Créditos → Detalle → Operación mensual; recarga; atrás/adelante | Aprobada |
| E2E-02 | Periodo y disposición en URL; recarga; historial del navegador; regreso al detalle | Aprobada |
| E2E-03 | Borrador por crédito · mes · disposición, sin contaminación, recuperable | Aprobada |
| E2E-04 | Validación monetaria (3 decimales, negativo, texto) sin redondeo; cero válido | Aprobada |
| E2E-05 | Primera: motor = O158 al centavo; banco Z158; +1.78 | Aprobada |
| E2E-06 | Segunda: 7,715.97 = 7,715.97; 0.00 sin afirmar conciliación | Aprobada |
| E2E-07 | Consolidado documental 489,811.71 / 489,809.93 / +1.78; capital 434,750.78 | Aprobada |
| E2E-08 | Operación del prototipo bloqueada con motivos; sin cálculo ficticio | Aprobada |
| E2E-09/10/23 | Guardar v1; solo lectura; persistencia tras recarga | Aprobada |
| E2E-11/12 | v2 exige motivo; v1 conservada; comparación solo de cambios | Aprobada |
| E2E-13/14 | Observación y evidencia posterior sin nueva versión ni cambio de huellas | Aprobada |
| E2E-15 | Historial dañado: aviso, guardado bloqueado, registro conservado, IDs no reutilizados | Aprobada |
| E2E-16 | Reporte completo: cifras, cobertura 2 de 2, exportación completa | Aprobada |
| E2E-16b | Mes sin versiones consultable por UI; sin importes; exportación restringida | Aprobada |
| E2E-17 | Reporte parcial: base comparable homogénea (1 de 2) y Estado total (2 de 2) | Aprobada |
| E2E-18 | Versión anterior elegida: advertencia, una versión por caso, URL deshacible | Aprobada |
| E2E-19 | Excel descargado igual al modelo de pantalla | Aprobada |
| E2E-20 / 20b | PDF real completo y parcial (carta horizontal, cifras, advertencias, sin controles) | Aprobada |
| E2E-21 | Aislamiento documental/demo (bx-120 operación sin cifras documentales) | Aprobada |
| E2E-22 | Navegación documental sin enlace al crédito de demostración | Aprobada |
| E2E-24 | Regresión Formato 01 preliminar, Formato 02, Ejecutivo | Aprobada |
| E2E-25 / 25b | JSON dañado y cuota excedida: errores específicos, sin falsas confirmaciones | Aprobada |
| A11Y-01 | axe (WCAG 2.0/2.1/2.2 A y AA) en 4 pantallas: 0 violaciones graves o críticas | Aprobada |
| A11Y-02 | Teclado: calcular y guardar con Enter, foco visible | Aprobada |
| RESP ×5 | 360, 390, 768, 1280, 1440 px sin desbordamiento horizontal | Aprobada |

### 4.3 No ejecutado (declarado)

| Verificación | Estado | Motivo |
|---|---|---|
| Lector de pantalla (NVDA / VoiceOver) | **No realizada** | Requiere sesión manual; no se afirma compatibilidad |
| Diálogo nativo de impresión del navegador | No automatizado | El PDF sale del mismo motor de impresión de Chromium (`page.pdf`) |
| Firefox / Safari | No ejecutado | Solo proyecto Chromium configurado |
| Excel abierto en Microsoft Excel | No ejecutado en IT06 | Se verifica el libro con ExcelJS (estructura, fórmulas, valores) |
| Sesiones con usuarios (Geovanni, Julia) | **Pendientes** | Guiones listos; ver documento complementario |

## 5. Accesibilidad y responsive

- **axe-core 4.x**, etiquetas `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`, sobre operación mensual (con cálculo), detalle de historial, reporte técnico y catálogo de reportes: **0 violaciones serias o críticas**.
- Primera corrida: 14 nodos de contraste reportados en reporte técnico y catálogo. Diagnóstico: medidos durante la animación de entrada (opacidad < 1). Con `prefers-reduced-motion: reduce` (que la app respeta) y la página estable: 0. **No es defecto del producto**; la prueba audita el estado final y lo documenta en el código.
- Teclado: operación completa de cálculo y guardado con Enter; foco visible (outline/box-shadow) verificado.
- Responsive: sin desbordamiento horizontal de página en 5 anchos. Las tablas anchas se desplazan dentro de su contenedor (IT05-P3-01, sin cambio).
- **Limitación:** una auditoría automática sin errores no demuestra cumplimiento WCAG 2.2 AA. Falta revisión manual con lector de pantalla y criterios no automatizables (orden lógico, textos alternativos con sentido, objetivos de arrastre, etc.).

## 6. Revisión de seguridad local

| Revisión | Resultado |
|---|---|
| `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function` en `src/` | Ninguna ocurrencia |
| Credenciales, tokens o llaves en `src/` | Ninguna (coincidencias solo textuales: «Secretaría», «Secretario(a)») |
| Enlaces externos `target="_blank"` | Los 3 llevan `rel="noreferrer"` |
| Inyección de fórmulas en Excel | Texto no confiable pasa por `textoSeguro` (antepone `'` a `= + - @ \t \r`) |
| Lectura de `localStorage`/`sessionStorage` | JSON validado; historial con validación de integridad y fail-closed (IT04-C); errores de cuota/JSON dañado sin falsas confirmaciones (E2E-25) |
| `npm audit` (dependencias de ejecución) | 11 moderadas (p. ej. `react-router` 6.x, `uuid`, `minimatch` vía `exceljs`) |
| `npm audit` (incluye desarrollo) | 19: 15 moderadas, 2 altas (`vite`, `source-map-js`), 2 críticas (`vitest`, `tinypool`) — **solo herramientas de desarrollo/pruebas**, no se empaquetan en el build |

**Limitaciones:** el prototipo no tiene autenticación, servidor ni control de acceso; el historial vive en el navegador del usuario (manipulable, sin respaldo, sin auditoría de identidad). No se ejecutó `npm audit fix --force` (implica cambios mayores de versión; queda en backlog).

## 7. Matriz de brechas institucionales

| Brecha | Estado | Quién la cierra |
|---|---|---|
| Correspondencia identidad documental ↔ crédito del maestro (hoja ↔ «Identificador») | Pendiente | Geovanni (IT05-P1-02) |
| Reglas de cálculo para créditos distintos de Banamex 120 | Sin evidencia | Geovanni / Excel fuente |
| TIIE de referencia fechada y fuente oficial | Pendiente | Geovanni |
| Separación intereses/capital en autorización contable | Pendiente | Julia (IT05-P1-03) |
| Cuatro reportes institucionales prioritarios | No identificados | Geovanni, Julia (IT05-P1-01) |
| Procedimiento de revisión/aprobación, firmas, SIACAM | Fuera de alcance; no implementado | SAFIN |
| Persistencia institucional (servidor, respaldo, bitácora con identidad) | No existe | Arquitectura / TI SAFIN |
| Autenticación y perfiles | No existe | TI SAFIN |
| Validación de capital bancario (434,750.78) | Sin fuente independiente | Geovanni / banco |

## 8. Backlog

| ID | Prioridad | Descripción |
|---|---|---|
| IT06-P1-01 | P1 | Realizar sesiones con Geovanni y Julia (guiones listos) y registrar resultados reales |
| IT05-P1-01..03 | P1 | Sin cambios (reportes prioritarios, correspondencia del maestro, separación contable) |
| P1-01..P1-08, P1-10 | P1 | Sin cambios (heredados) |
| IT06-P2-01 | P2 | Revisión manual con lector de pantalla (NVDA y VoiceOver) del circuito |
| IT06-P2-02 | P2 | Actualizar dependencias de desarrollo con vulnerabilidades altas/críticas (`vite`, `vitest`) y `react-router` |
| IT06-P2-03 | P2 | Ejecutar E2E también en Firefox y WebKit |
| IT06-P3-01 | P3 | En selección parcial, las cifras declaran «1 de 1» (base = filas seleccionadas); evaluar mostrar también el universo |
| IT06-P3-02 | P3 | Abrir el Excel exportado en Microsoft Excel como verificación manual |
| IT05-P3-01 | P3 | Tabla de detalle ancha en móvil (sin cambio) |

## 9. Cierre por niveles y dictamen

| Nivel | Criterio | Estado |
|---|---|---|
| **A · Técnico** | Suites verdes, regresión financiera reproducida, P1 de auditoría corregido, E2E versionadas, a11y automatizada y responsive, seguridad local revisada | **Alcanzado** |
| **B · Validación de usuarios** | Sesiones con Geovanni y Julia con resultados registrados | **No alcanzado** (sesiones pendientes) |
| **C · Institucional** | Dictamen de SAFIN sobre reglas, correspondencias, procedimiento y uso | **No alcanzado** |

**Dictamen técnico (Nivel A): GO** para usar el prototipo en sesiones de validación con usuarios, con los datos documentales de Banamex 120 y las advertencias visibles («BORRADOR / NO OFICIAL», «No validado por SAFIN»).

**Dictamen institucional (Niveles B y C): NO-GO.** No hay validación de usuarios ni de SAFIN; no procede uso operativo, emisión de reportes oficiales ni declaración de preparación para producción.

## 10. Archivos

- Nuevos: `playwright.config.ts`, `e2e/ayudas.ts`, `e2e/circuito.spec.ts`, `e2e/calculo-historial.spec.ts`, `e2e/reportes.spec.ts`, `e2e/pdf.spec.ts`, `e2e/accesibilidad.spec.ts`.
- Modificados: `src/data/reportes/operacion/modelo.ts`, `src/utils/excel.ts`, `src/pages/reportes/ReporteOperacionMensual.tsx`, `src/index.css` (impresión), `src/components/layout/shell.module.css` (768 px), pruebas unitarias, `package.json`/`package-lock.json` (`@playwright/test`, `@axe-core/playwright`, script `test:e2e`), `vitest.config.ts` (excluye `e2e/`), `.gitignore` (artefactos de Playwright).

**Ejecutar E2E:** `npx playwright install chromium` (una vez) y `npm run test:e2e`. Reporte HTML en `playwright-report/` (ignorado por git).

## Restricciones respetadas

Sin push, merge ni PR. Sin cambios en `seed.ts`, motor, reglas ni identidades documentales. Sin aprobaciones, firmas ni SIACAM. Dato faltante ≠ cero. No se inventaron resultados, evidencias ni validaciones de usuario.
