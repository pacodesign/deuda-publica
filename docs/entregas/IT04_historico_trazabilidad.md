# IT04 · Histórico, trazabilidad y revisión de resultados

29 de octubre de 2026 · Rama `feat/operacion-mensual-it04`, creada desde `feat/operacion-mensual-it03` (commit `0971723cfe924bfbf2aa1bae08648cb6881622d4`).

**Estado:** implementado en local, sin push. 356 pruebas automatizadas (28 nuevas), tipado y build correctos. El recorrido completo se verificó en navegador. El historial es **técnico y local del prototipo**: no es un registro institucional ni hay validación de SAFIN.

> El documento de instrucciones llegó truncado en la sección 35 ("Definición de terminado"). Se implementó con base en las secciones 1–34 y los criterios CA-01 a CA-30.

## A. Diagnóstico inicial

**Punto de partida**
- Rama `feat/operacion-mensual-it03` en `0971723`, igual que en GitHub. IT01–IT03 y el correctivo presentes, sin trabajo posterior.
- Arquitectura sin cambios: React 19, TypeScript, Vite 5, HashRouter, design system M3, Tailwind, Vitest, motor con `BigInt`. `localStorage` ya se usaba (tema, firmantes, municipal), así que el historial local es coherente con la arquitectura.

**Reutilizado**
- Del motor: `construirSnapshot`, `canonico`, `huella`, `congelar`, `compararIntereses`, `contextoFinanciero`, `evaluarOperacion` y los casos documentales.
- De la interfaz: `Select`, `TextField`, `Tag`, `InlineNotice`, el patrón de parámetros de URL de IT01 (`?version=`, `?comparar=`) y el selector de documento de IT02.

**Almacenamiento**
- Contrato `RepositorioHistorial`, independiente de React y del motor.
- Implementación con `localStorage`, en una clave propia (`deuda-proto:historial-tecnico:v1`). Si no está disponible, funciona en memoria y lo advierte.
- Los borradores de IT02 (`sessionStorage`) no se tocan.

## B. Contrato de snapshot (esquema 2)

**Qué cambió respecto del esquema 1** (`SCHEMA_SNAPSHOT = 2`)
- `regla`: agrega `descripcion`, `evidencia` (archivo, hoja y celdas de O, L e I) y `redondeo.momento`. Ya tenía `id`, `version`, `formulaExcel`, `baseDias`, `convencionDias`, `tasaIntegrada`, `redondeo.funcion/decimales/modo`, `alcance` y `estadoVerificacion`.
- `contexto.ubicacionDocumental`: agrega `archivo`.
- `resultadoArchivo` (nuevo): resultado que registra el Excel para el caso (O158 u O155), con su referencia. Es `null` en la operación.
- **Normalización por unidad** (`normalizacion.ts`):
  - MXN a dos decimales: `100`, `100.0` y `100.00` dan `100.00`.
  - Tasas sin ceros sobrantes y sin perder precisión: `6.79610` da `6.7961`.
  - Días como entero; fechas ISO validadas.
  - Un valor que no es válido para su unidad no se normaliza a la fuerza.
- `huellaCalculo` se calcula sobre partes canónicas que el propio snapshot guarda (contexto, ubicación, insumos en orden fijo y regla). Así puede **recalcularse al cargar**.
- `verificarSnapshot()` comprueba el esquema, los campos y ambas huellas recalculadas, y rechaza cualquier esquema distinto de 2 como "esquema desconocido". No hubo snapshots de esquema 1 persistidos.

**Evidencia de la regla** (no se inventó ninguna)
- `Crédito BX.xlsm / 120_Primera / O158, L158, I158`.
- `Crédito BX.xlsm / 120_Segunda / O155, L155, I155`.
- TIIE: `TIIE / A3116:B3116`, con fecha de referencia `2026-05-25` conservada en el insumo.

## C. Modelo del historial

| Entidad | Contenido |
|---|---|
| `VersionTecnica` | `id = casoId#vN`, `schemaVersion` del registro (1), `tipoRegistro: 'version-tecnica'`, `casoId`, `naturaleza`, `contexto`, `version` (contador **del caso**), `estadoCalculo`, `estadoComparacion`, `estadoValidacionInstitucional: 'no-disponible'` (único valor admitido), `snapshot` (congelado), `huellaCalculo`, `huellaComparativo`, `contenidoCanonico`, `creadoEn` (hora local, no oficial), `versionAnteriorId`, `motivoCambio`, `referenciasEvidencia` |
| `EventoRevision` | `id = casoId#eN`, tipo (versión guardada, nueva versión, observación o seguimiento sin cálculo), versión relacionada, descripción, tipo de observación, referencia, `autor: 'Usuario local no autenticado'` |
| `ReferenciaEvidencia` | Referencia documental, o documento seleccionado localmente en estado `archivo-no-almacenado` (nombre, tipo y tamaño; sin archivo, enlace ni bytes) |

**Identidad del caso**
- `naturaleza | doc:<identidad documental>` o `credito:<id>` `| disposición | periodo | intereses-ordinarios`.
- Banamex 120 documental y `bx-120` nunca comparten caso.

**Reglas del repositorio** (`historial/repositorio.ts`)
- **Guardar versión:**
  - Solo con cálculo `calculado` y vigente, y datos bancarios no inválidos ni de otro contexto.
  - No se guarda nada bloqueado, desactualizado o con error.
  - Sí se puede guardar con la comparación pendiente; ese estado queda registrado.
- **Idempotencia:**
  - Si ya existe una versión del caso con la misma `huellaComparativo` **y** el mismo `contenidoCanonico`, se devuelve esa versión (`duplicada`) y no se crea otra.
  - No se confía solo en el hash.
  - Las observaciones son eventos aparte: dos observaciones son dos eventos.
- **Nueva versión:** vN+1 exige motivo; se vincula con la anterior y nunca la sobrescribe.
- **Observación:** agrega un evento; no toca el snapshot ni sus huellas. Con `versionId: null` es un **seguimiento de caso sin cálculo**.
- **Integridad al cargar:**
  - Se revisan esquema, estructura, `contenidoCanonico`, ambas huellas recalculadas, la identidad frente al contenido y el estado institucional.
  - Los registros dañados o de esquema desconocido se reportan, se excluyen y **se conservan tal cual** al escribir.
  - Si el JSON completo está dañado, el guardado se bloquea y no se sobrescribe.
- **Errores:** cuota excedida o almacenamiento deshabilitado dan un mensaje específico; no se informa éxito y la pantalla sigue editable.

**Restricciones institucionales**
- No hay estados ni acciones de aprobar, autorizar, validar, pagar, contabilizar, cerrar o firmar.
- El estado institucional siempre es "no disponible". Un registro manipulado con otro valor se rechaza al cargar.

**Decisión D-01 (cambio controlado al comparador de IT03)**
- En el caso documental se puede comparar un importe bancario **capturado para esa misma revisión**: mismo contexto documental, identidad, disposición y periodo.
- Queda marcado como `captura-local` (fuente "Captura local en la revisión del caso documental"); no se presenta como dato del Excel.
- La captura con contexto de operación del prototipo sigue siendo incompatible (N10).
- Se actualizó una aserción de IT03 y se agregó la contraria.
- Motivo: permitir el recorrido de corrección sin fabricar datos del archivo.

## D. Cambios de interfaz

Todo está dentro de Operación mensual, sin rutas ni dashboards nuevos.

- **"Cálculo y comparación" (operación del mes):**
  - Nueva subsección "Historial y revisiones".
  - Con el cálculo bloqueado no hay botón de guardar: muestra el motivo y un "Seguimiento de caso sin cálculo" con su formulario.
- **"Caso documental de referencia":**
  - Etiqueta "Referencia documental de prueba — no validada institucionalmente".
  - Campo opcional "Intereses del banco para esta revisión": vacío usa Z158; con valor, es una captura local.
  - Después de "Calcular intereses": "Guardar versión técnica", con el texto "Se guardará una versión de esta previsualización en el historial local del prototipo. No constituye un registro o autorización institucional."
  - Si ya está guardada: "Esta previsualización ya está guardada como vN" con "Ver vN".
  - Para v2 o posteriores, el motivo es obligatorio.
- **Tabla de versiones:** versión, fecha local, intereses del Estado y del banco, diferencia con signo, estado técnico (versión inicial, guardada o con observaciones) y "Ver detalle".
- **Detalle de versión (solo lectura, `?version=`):**
  - Resultado y capital, este último sin validación independiente.
  - Datos utilizados con su referencia y la fecha de la TIIE.
  - Regla, fórmula, redondeo, evidencia y ubicación.
  - Evidencias y limitaciones; un documento local aparece como "Referencia al documento — archivo no almacenado".
  - Huellas y esquema, aclarando "huella funcional, no firma".
  - Observaciones con su bitácora y formulario; "Comparar versiones".
- **Comparación (`?comparar=`):**
  - Tabla de campos que cambiaron (anterior, nuevo, lectura neutral), lista de "Sin cambios" y motivo registrado.
  - Se genera con `compararVersiones()` desde snapshots guardados, sin valores fijos.
  - Bloquea versiones de otro crédito, identidad, disposición, periodo o naturaleza.
- Atrás y adelante del navegador recorren detalle y comparación.

**Nuevos:** `src/components/operacion/HistorialRevisiones.tsx`, `src/data/operacion/historial/{tipos,repositorio,comparar}.ts`, `src/data/operacion/calculo/normalizacion.ts`.

**Modificados:**
- `snapshot.ts` (esquema 2 y `verificarSnapshot`).
- `motor.ts` (regla e insumos canónicos, `huellaDeCalculo`, D-01).
- `tipos.ts` (`ubicacionDocumental.archivo`).
- `contexto.ts`, `CalculoComparacion.tsx` y `PreparacionInsumos.tsx` (el estado del documento sube al componente padre).
- Pruebas.

## E. Pruebas

**Automatizadas (Vitest):** 356 ejecutadas · 28 nuevas (26 en `historial/historial.test.ts`, 2 de render) · 356 aprobadas · 0 fallidas. Tipado y build correctos.

| Prueba | Cobertura |
|---|---|
| T01 | v1, huellas, estado institucional no disponible, evento |
| T02 / T19 | Duplicado (mismo snapshot y `482,093.96` con comas); dos observaciones son dos eventos |
| T03 | 100 / 100.0 / 100.00 dan la misma huella; 0 da 0.00 |
| Tasas | 6.79610 equivale a 6.7961 (misma huella de cálculo) |
| T04 / T08 | Cambio de banco: misma `huellaCalculo`, otra integral; v2 exige motivo, se vincula y v1 queda intacta (1.78 contra 1.74) |
| T05 | Versión de regla 2 en un fixture controlado: otra huella; la regla real sigue en v1 |
| T06 | Referencia documental distinta: otra huella integral |
| T07 | Observación vacía rechazada; la observación no cambia huellas ni contenido |
| T09 | Comparación: solo `banco.intereses.valor` y `comparacion.diferencia` cambian |
| T10–T13 | Disposición, periodo, identidad y naturaleza incompatibles |
| T14 | Bloqueado: rechazado; el seguimiento sin cálculo se registra; el borrador se conserva |
| T15 | Resultado desactualizado: rechazado |
| T16 | Persistencia entre instancias; registros congelados al cargar |
| — | Memoria cuando no hay almacenamiento; cuota excedida sin escritura parcial |
| T17 | JSON corrupto: bloqueado y no sobrescrito. Registro manipulado: excluido y conservado |
| T18 | Esquema 99: identificado como desconocido |
| — | Estado institucional "aprobado" manipulado: rechazado |
| T20 | Documento local: `archivo-no-almacenado`, sin URL |
| T21 | 482,095.74 · +1.78 · 7,715.97 · 0.00 |
| T22 | Los borradores de IT02 no cambian |
| — | Banco inválido o de otra disposición: no se guarda; comparación pendiente: se guarda con ese estado |
| Render | Operación bloqueada sin botón de guardar y con seguimiento; versiones, detalle y comparación desde la URL; sin botones de aprobar, autorizar, validar, cerrar o firmar |

**Navegador (Playwright local; script en el scratchpad, no versionado)**
- **Operación:** sin botón de guardar; seguimiento registrado.
- **Caso documental:** calcular, guardar v1, mensaje de "ya guardada"; tras recargar, el historial persiste.
- **v1:** detalle y observación.
- **Corrección:** capturar 482094.00; v2 sin motivo se rechaza; con motivo se crea. La tabla muestra v2 (+ $1.74) y v1 (+ $1.78, con observaciones).
- **Comparación:** importe, fuente (Excel → captura local), referencia, estado de la fuente y diferencia (1.78 → 1.74).
- **Navegación:** atrás y adelante funcionan.
- **Almacenamiento corrupto:** "Historial local no disponible" y el dato queda intacto.
- **Regresión:** Inicio, Composición, Saldos/pagos, Histórico, Reportes, Inteligencia, Municipal, explorador y detalle cargan.
- Tablet y móvil sin desbordamiento horizontal; 0 errores de consola.

**Limitaciones**
- No se probó con lector de pantalla ni se midió contraste con herramienta.
- Las pruebas de navegador no están versionadas.
- La hora es la del navegador.
- `localStorage` se puede editar desde las herramientas del navegador; la verificación de huellas detecta inconsistencias, no manipulación deliberada.
- La acción "Usar como base para una nueva revisión" no se implementó (opcional; backlog U-04).

## F. Recorrido de referencia: Banamex 120, junio 2026 (prueba documental del prototipo)

1. Operación mensual de BX 120 · junio · Primera → "Calcular intereses" en el caso documental: $482,095.74; banco (Z158) $482,093.96; + $1.78.
2. "Guardar versión técnica" crea **v1** (`documental|doc:banamex-120-p04-0814128|120_Primera|2026-06|intereses-ordinarios#v1`).
3. Recargar: la v1 sigue en "Historial y revisiones".
4. "Ver detalle de v1" → observación "Diferencia por revisar". La v1 queda "Con observaciones (1)" y sus huellas no cambian.
5. Escenario controlado: "Intereses del banco para esta revisión" = 482094.00 (captura local) da + $1.74.
6. "Guardar versión técnica" sin motivo se rechaza; con motivo crea **v2**, vinculada a la v1.
7. "Comparar versiones" (v1 contra v2) muestra el importe del banco 482093.96 → 482094.00, la fuente Excel → captura local y la diferencia 1.78 → 1.74. Sin cambios: regla, saldo, TIIE, intereses del Estado, capital.

Todo esto es una prueba documental del prototipo: no es un registro oficial y la relación con `bx-120` sigue sin confirmarse.

## G. Backlog

**Resueltos en IT04**
- Evidencia y momento del redondeo en el snapshot.
- Normalización por unidad e idempotencia.
- Historial local versionado con validación de integridad.
- Separación entre caso documental y operación.

**Nuevos**

| ID | Prioridad | Descripción | Impacto | Estado | Dependencia | Iteración | Responsable |
|---|---|---|---|---|---|---|---|
| IT04-P1-01 | P1 | Persistencia segura y multiusuario (backend) | El historial solo existe en un navegador | Pendiente | Infraestructura SAFIN | Posterior | SAFIN TI |
| IT04-P1-02 | P1 | Identidad real de usuario y permisos | Autoría "Usuario local no autenticado" | Pendiente | Autenticación institucional | Posterior | SAFIN TI |
| IT04-P1-03 | P1 | Definición institucional de revisión y autorización | No existen estados institucionales | Pendiente | Geovanni, Julia, área jurídica | IT05/IT06 | SAFIN |
| IT04-P2-01 | P2 | Huella criptográfica (SHA-256) si se requiere resistencia a manipulación | FNV-1a no es criptográfica | Pendiente | IT04-P1-01 | Posterior | Equipo |
| IT04-P2-02 | P2 | Hora oficial del servidor | La hora local no es prueba oficial | Pendiente | IT04-P1-01 | Posterior | SAFIN TI |
| U-03 | P3 | La sección de historial alarga aún más la página de una disposición | UX en móvil | Pendiente | U-01 | IT06 | Equipo |
| U-04 | P3 | "Usar como base para una nueva revisión" | Comodidad al corregir | Pendiente | — | IT05/IT06 | Equipo |

**Se conservan sin cambios** (no se cierran sin evidencia):
- P1-01 a P1-08 y P1-10.
- P2-03, P2-05 y P2-06 (el almacenamiento real de avisos sigue pendiente).
- P3-01, P3-02, P3-03, U-01 y U-02.

**Riesgos para IT05**
- Que un reporte tome versiones técnicas locales como obligaciones autorizadas.
- Que se sumen versiones de casos documentales con operaciones.
- Que se ignore la cobertura parcial o la falta de comparación.

## H. Handoff para IT05

**Datos que IT05 puede consumir** (vía `RepositorioHistorial`)
- `versionesDe(casoId)` y `ultima(casoId)`; `VersionTecnica.snapshot` con `resultadoEstado`, `insumosBanco`, `comparacion` (diferencia y motivo), `fuentes`, `limitaciones`, `regla` y `estadoIntegridad`.
- Eventos de observación y seguimiento.
- Cobertura por crédito y periodo, derivada de `casoId` (naturaleza, identidad, disposición y periodo).

**IT05 NO debe interpretar una versión técnica local como una obligación institucional autorizada.**
- `estadoValidacionInstitucional` siempre es `no-disponible`.
- Solo `naturaleza: 'documental'` corresponde a referencias del Excel, y son de prueba.
- Las operaciones del prototipo siguen bloqueadas.
- Cualquier reporte debe separar naturalezas y declarar cobertura y limitaciones.

## Restricciones respetadas

- No hay fórmulas nuevas; los resultados de IT03 siguen al centavo.
- No se tocaron `seed.ts`, `generate.ts`, `tasas.ts`, `types.ts`, `correspondencia.ts` ni `borrador.ts`.
- No hay backend, autenticación, firmas, aprobaciones, reportes, OCR, almacenamiento de archivos ni dependencias nuevas.
- No se tocaron módulos fuera del circuito mensual.
- Sin push, merge ni PR.
