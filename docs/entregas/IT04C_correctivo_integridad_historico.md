# IT04 · Correctivo de integridad del histórico, versiones y evidencias

29 de octubre de 2026 · Rama `feat/operacion-mensual-it04`, sobre el commit auditado `c5f76198d3f63e839a1bb14362f6a8dd27f4d99a`.

**Estado:** corregido en local, sin push. 393 pruebas automatizadas (37 nuevas), tipado y build correctos, verificados de nuevo en este entorno. El motor financiero no cambió (`src/data/operacion/calculo/` sin diferencias) y los resultados de Banamex 120 se mantienen al centavo.

## A. Diagnóstico técnico

**Punto de partida**
- Rama `feat/operacion-mensual-it04` en `c5f7619`, igual que en GitHub, sin trabajo posterior.
- Antes de corregir se volvió a ejecutar la suite: 356 de 356 pruebas aprobadas.

**Archivos inspeccionados**
- `historial/{repositorio,tipos,comparar,historial.test}.ts`.
- `calculo/{snapshot,canonico,normalizacion,motor,tipos}.ts`.
- `HistorialRevisiones.tsx`, `CalculoComparacion.tsx`, `OperacionMensual.tsx`, `operacionMensual.test.tsx`.
- La entrega IT04.

**Reproducción** (prueba temporal sobre `c5f7619`, después eliminada)

| Hallazgo | Reproducido | Causa técnica |
|---|---|---|
| IT04-AUD-01 | Con v2 dañada, la versión siguiente se generó como **v2** otra vez (IDs `v1, v2, v2`). Con e2 dañado, dos eventos recibieron **e3** | El número de versión salía de la última versión **válida** y el de evento del conteo de eventos **válidos**; los registros dañados conservados no reservaban su ID |
| IT04-AUD-02 | Una versión con `versionAnteriorId` igual a su propio ID se aceptaba como válida | `validarVersion` no revisaba relaciones (anterior, ciclo, caso, fecha) ni los metadatos frente al snapshot; `validarEvento` no revisaba la versión referida |
| IT04-AUD-03 | Dos versiones con distinta referencia del resultado del archivo daban **0 cambios** | El comparador recorría una lista fija de campos; `resultadoArchivo.referencia`, `ubicacionDocumental`, unidades, contexto y motivo bancario y parámetros no se comparaban |
| IT04-AUD-04 | Guardar el mismo cálculo con un documento nuevo devolvía `duplicada` y la referencia **se perdía** | La idempotencia devolvía la versión existente y descartaba `referenciasEvidencia` |

**Solución seleccionada**
- Reserva de todos los IDs del almacén y política fail-closed por caso.
- Validación relacional en dos fases.
- Diff estructural completo de los snapshots, con garantía contra "Sin cambios" falsos.
- Evento `evidencia-referenciada` para evidencias posteriores, sin crear versiones.

## B. Cambios implementados

**Archivos modificados**
- `src/data/operacion/historial/tipos.ts`:
  - `SCHEMA_EVENTO = 2`; se leen eventos de esquema 1 y 2.
  - Tipo `evidencia-referenciada` y campo `evidencia` en el evento.
  - `ProblemaHistorial` con `casoId` atribuible y tipo de registro.
  - `problemaEvidencia()`: conjunto exacto de campos, longitudes, tamaño no negativo, estado coherente con el tipo y sin caracteres de control.
  - `claveEvidencia()`.
- `src/data/operacion/historial/repositorio.ts`, reescrito:
  - **Reserva de IDs:** los IDs presentes en el almacén (válidos, inválidos, de esquema desconocido o duplicados) quedan ocupados. La versión siguiente es mayor que cualquier `casoId#vN` presente; los eventos se reservan sobre cualquier `casoId#eN` presente.
  - **Fail-closed:**
    - Un caso con versiones dañadas, de esquema desconocido, con relación inválida o con ID duplicado no admite versiones nuevas (`historial-inconsistente`, con mensaje específico).
    - Si una versión dañada no puede atribuirse a ningún caso, **ningún caso** admite versiones nuevas.
    - Las observaciones y evidencias sobre versiones **válidas** siguen permitidas: sus IDs también quedan reservados.
    - Los demás casos operan con normalidad.
  - **Validación de versiones:**
    - Naturaleza, contexto (5 campos exactos), estado del cálculo y estado de la comparación deben coincidir con el snapshot.
    - Fecha ISO válida, motivo y evidencias válidos; se detecta la autorreferencia.
    - Relaciones: v1 sin anterior; vN con anterior válida del mismo caso, menor en número y no posterior en fecha. Se itera hasta estabilizar, porque excluir una versión invalida a las que dependen de ella.
  - **Validación de eventos:**
    - Esquema 1 o 2, ID con el prefijo del caso, tipo conocido, autoría local, fecha ISO, descripción y tipo de observación coherente con el tipo de evento.
    - Evidencia válida solo en `evidencia-referenciada`.
    - Relación: la versión existe, es válida y es del mismo caso. `version-guardada` corresponde a una v1. `nueva-version` coincide con la anterior de la versión. Un seguimiento sin cálculo no se liga a una versión.
  - **IDs duplicados en el almacén:** ningún registro con ese ID se usa (`id-duplicado`).
  - **Escritura:**
    - Una sola lectura y una sola escritura por operación; versión y evento van juntos.
    - Si el almacén cambió entre la lectura y la escritura (otra pestaña), devuelve `conflicto` y no escribe.
    - Comprueba que ningún ID nuevo esté ocupado.
    - Los registros dañados se reescriben byte a byte tal cual.
  - **Resultados estructurados:** `creada`, `duplicada` (con `evidenciasRegistradas`), `evento-registrado`, `evidencia-duplicada`, `rechazada`, `historial-inconsistente`, `conflicto` y `error` (cuota o escritura).
  - **API nueva:** `registrarEvidencia()`, `evidenciasDe()`, `bloqueoVersiones()`; el estado expone `casosBloqueados` y `versionesNoAtribuibles`.
  - **Guardado duplicado:** sin evidencia nueva, `duplicada` sin evento. Con evidencia nueva, un evento por referencia no registrada y ninguna versión. Con evidencia inválida, `rechazada` y el almacén no se toca.
- `src/data/operacion/historial/comparar.ts`, reescrito:
  - Diff de **todas las hojas** del snapshot con etiquetas legibles por ruta, por ejemplo "Resultado del archivo · referencia documental", "Ubicación documental · archivo" o "TIIE de referencia · fecha de referencia".
  - Las listas se indexan por `id` o `etiqueta`; la ausencia se muestra como "(ausente)".
  - Se omiten solo campos derivados (huellas, `fuentes`, `comparacion.estadoValor`/`bancoValor`, `estadoIntegridad`).
  - Si el contenido canónico difiere sin cambios explicados, se agrega "Otros cambios del contenido". Nunca se declara igualdad falsa.
  - El cambio de origen Excel → captura local se lee como "no implica confirmación del banco".
- `src/components/operacion/HistorialRevisiones.tsx`:
  - Aviso "Historial incompleto en este caso" con el mensaje del bloqueo; guardado deshabilitado. Si el caso está incompleto, no se marca ninguna versión como "(última)".
  - Detalle de versión con evidencias "Registradas al crear la versión" e "Incorporadas después" (fecha local y "no verificada por SAFIN"), y el formulario **"Agregar referencia de evidencia"**. Al registrar, muestra "Se agregó una referencia documental a esta versión. El cálculo y su huella financiera no se modificaron."
  - Si la previsualización ya está guardada y hay un documento seleccionado que no está registrado, ofrece "Registrar el documento seleccionado en vN".
  - Bitácora con los eventos de evidencia.
- Pruebas: dos aserciones de IT04 se adaptaron al contrato nuevo. JSON corrupto ahora devuelve `historial-inconsistente`, y una versión manipulada ahora también reporta su evento huérfano. T09 usa la ruta `insumosBanco.intereses.valor`.

**Archivo nuevo:** `src/data/operacion/historial/correctivo.test.ts` (36 pruebas).

**Compatibilidad de esquemas**
- Las versiones siguen en `SCHEMA_REGISTRO = 1` y el snapshot en el esquema 2, sin cambios.
- Los eventos nuevos se escriben con el esquema 2 (`evidencia` explícito, `null` salvo en eventos de evidencia).
- Los eventos de esquema 1 de IT04 se leen tal cual, sin inventarles el campo, y no pueden ser de evidencia.
- No hubo migración ni reescritura.

## C. Matriz de correcciones

| Hallazgo | Causa | Corrección | Archivo | Prueba | Resultado |
|---|---|---|---|---|---|
| IT04-AUD-01 | Contadores basados solo en registros válidos | Reserva de todos los IDs del almacén; fail-closed por caso (o global si no es atribuible); escritura única con detección de cambio entre lectura y escritura | `repositorio.ts` | N01–N06, escritura única y conflicto, navegador | **Resuelto** |
| IT04-AUD-02 | Sin validación de metadatos frente al snapshot ni de relaciones | Invariantes de versión y evento; relaciones en dos fases; evidencias validadas | `repositorio.ts`, `tipos.ts` | N07–N12, fecha, evidencia inválida, eventos de esquema 1 | **Resuelto** |
| IT04-AUD-03 | Comparador con lista fija de campos | Diff de todas las hojas + garantía de contenido canónico | `comparar.ts` | C01–C09, T09 | **Resuelto** |
| IT04-AUD-04 | La idempotencia descartaba evidencias | Evento `evidencia-referenciada`; registro en duplicados; `registrarEvidencia()`; deduplicación por clave normalizada | `repositorio.ts`, `tipos.ts`, `HistorialRevisiones.tsx` | E01–E09, render, navegador | **Resuelto** |

## D. Evidencia QA

**Automatizadas (Vitest, en este entorno)**
- 393 ejecutadas · 37 nuevas (36 en `historial/correctivo.test.ts` y 1 de render) · 393 aprobadas · 0 fallidas.
- TypeScript sin errores; build correcto.

**Navegador (Playwright local, script en el scratchpad, no versionado; no es una prueba E2E del repositorio)**
- **Evidencias:**
  - v1 con documento; un segundo documento con el mismo cálculo responde "ya guardada como v1… Se registró 1 referencia nueva" y no crea versión.
  - Desde el detalle, "Agregar referencia de evidencia" registra la referencia; repetirla responde "Esa referencia ya está registrada".
- **v2:** se guarda con motivo.
- **v2 y e2 dañados en `localStorage`:**
  - Aparece "Historial incompleto en este caso"; "Guardar versión técnica" queda deshabilitado; la v1 no se presenta como "(última)".
  - La observación nueva recibe `e5` (no reutiliza `e2`) y la v2 dañada queda intacta byte a byte.
- **Segunda disposición:** guarda su v1 con normalidad.
- **Regresión:** Inicio, Composición, Saldos/pagos, Histórico, Reportes, Inteligencia, Municipal y explorador cargan.
- Móvil sin desbordamiento horizontal; 0 errores de consola.

**Limitaciones**
- `localStorage` no ofrece transacciones ni concurrencia multiusuario. La detección de conflicto cubre escrituras de otra pestaña entre la lectura y la escritura de una operación, no escritores simultáneos en el mismo instante.
- Sin lector de pantalla.
- Las pruebas de navegador no están versionadas (P3-02).
- La UI no ofrece reparación: es intencional.

## E. Resultado de integridad

1. **Versión dañada conservada sin colisión:** N01 (no se genera `#v2`; el registro se conserva idéntico) y N03 (un esquema desconocido no libera su ID).
2. **Evento dañado conservado sin colisión:** N02 (la observación nueva es `#e4` en la prueba y `#e5` en el navegador).
3. **Relaciones inconsistentes rechazadas:** N07 (versión inexistente), N08 (otro caso), N09 (ciclo), anterior posterior en fecha, N10 (contexto), N11 (estado) y N12 (tipo y fecha).
4. **Comparación documental completa:** C01–C08 (referencia, ubicación, fuente bancaria, evidencia de regla, estado de fuente, fuente del resultado del archivo, fecha TIIE y contenido no clasificado).
5. **Evidencia sin duplicar versión:** E01, E07 (una sola versión; huellas y contenido sin cambios).
6. **Idempotencia financiera conservada:** T02, E08.
7. **Versiones anteriores intactas:** T04/T08, N01, E06.

## F. Regresión financiera

Calculada desde los insumos documentados en cada prueba.

| Caso | Esperado | Obtenido | Diferencia | Resultado |
|---|---|---|---|---|
| Banamex 120 · 120_Primera · intereses Estado | 482,095.74 | 482,095.74 | 0.00 | Pasa |
| 120_Primera · Estado − Banco | +1.78 | +1.78 | 0.00 | Pasa |
| Banamex 120 · 120_Segunda · intereses Estado | 7,715.97 | 7,715.97 | 0.00 | Pasa |
| 120_Segunda · Estado − Banco | 0.00 | 0.00 | 0.00 | Pasa |
| Consolidado intereses Estado / Banco / Diferencia | 489,811.71 / 489,809.93 / +1.78 | Igual | 0.00 | Pasa |
| Capital solicitado por el banco | 434,750.78 | 434,750.78 | 0.00 | Pasa (sin validación independiente) |

## G. Backlog

**Resueltos:** IT04-AUD-01, IT04-AUD-02, IT04-AUD-03 e IT04-AUD-04.

**Parciales**
- Concurrencia entre pestañas: se detecta un cambio entre la lectura y la escritura de una operación, pero no hay bloqueo entre escritores simultáneos. Depende de IT04-P1-01 (backend).

**Pendientes**

| Tipo | Pendientes |
|---|---|
| Técnicos | IT04-P1-01 persistencia segura y multiusuario · IT04-P2-01 huella criptográfica · IT04-P2-02 hora oficial · **IT04-C-01 (nuevo, P2)** procedimiento explícito y probado de recuperación del historial dañado (hoy solo se bloquea y se reporta; sin reparación) |
| Contractuales y de fuentes (sin evidencia nueva) | P1-01 a P1-08, P1-10, P2-03, P2-05, P2-06 |
| Institucionales | IT04-P1-02 identidad y permisos · IT04-P1-03 definición de revisión y autorización · P3-03 validación con Geovanni y Julia |
| UX/UI | U-01, U-02, U-03 (la sección de evidencias alarga el detalle), U-04 "Usar como base", P3-01 lector de pantalla, P3-02 E2E versionadas |

**Riesgos para IT05**
- Consumir el historial sin filtrar por los registros válidos.
- Ignorar `casosBloqueados` o `versionesNoAtribuibles`.
- Tomar una versión técnica como obligación autorizada.

## H. Handoff para IT05

**Qué garantiza ahora el repositorio** (en el flujo normal de la aplicación)
- IDs únicos de versiones y eventos; nunca se reutiliza uno presente en el almacén.
- Versiones relacionadas (anterior del mismo caso, menor y no posterior) y snapshots verificables (esquema, contenido canónico y huellas recalculadas).
- Eventos ligados a versiones válidas del mismo caso.
- Evidencias trazables: iniciales y posteriores, con fecha local; solo metadatos.
- Comparación de versiones sin ocultar cambios.
- Detección de registros dañados, que se excluyen y se conservan.
- Estados de bloqueo por caso o global.

**Qué NO garantiza**
- Persistencia institucional.
- Autenticidad criptográfica (FNV-1a; `localStorage` es editable).
- Concurrencia multiusuario.
- Identidad real de usuarios.
- Aprobación, autorización o integración contable.

**Regla para IT05:**
- Consumir solo lo que entrega el repositorio (`versionesDe`, `eventosDe`, `evidenciasDe`), que ya excluye registros inválidos.
- Consultar `bloqueoVersiones(casoId)` y `estado().problemas` para declarar cobertura incompleta.
- No tratar ninguna versión técnica local como información oficialmente validada.

## Restricciones respetadas

- No se borró, reenumeró ni sobrescribió ningún registro dañado.
- No se modificaron snapshots ni huellas históricas.
- Sin cambios al motor, las fórmulas, el seed ni los borradores.
- No hay backend, reportes de IT05, aprobaciones, firmas ni dependencias nuevas.
- Sin push, merge ni PR.
