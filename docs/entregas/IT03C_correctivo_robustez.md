# IT03 · Correctivo de robustez financiera y preparación para versionado

29 de octubre de 2026 · Rama `feat/operacion-mensual-it03`, sobre el commit auditado `ce58f7437f8d6e5b70d14e60aacbbc9ab1671454`.

**Estado:** corregido en local, sin push. 328 pruebas automatizadas (34 nuevas), tipado y build correctos. Los resultados financieros verificados no cambian al centavo.

## A. Diagnóstico

**Punto de partida**
- Rama `feat/operacion-mensual-it03` en `ce58f74`, igual que en GitHub, sin trabajo posterior. IT01, IT02 e IT03 presentes.
- Arquitectura confirmada: React 19 + TypeScript + Vite + React Router + design system M3 + Vitest; datos locales.

Antes de corregir se reprodujeron los hallazgos con una prueba temporal (luego eliminada):

| Hallazgo | Reproducción en `ce58f74` | Causa técnica |
|---|---|---|
| IT03-P1-01 | `consolidar` con capital `"1.001"` **lanza excepción** | El filtro `^-?\d+(\.\d+)?$` admitía más de dos decimales; `aTexto(…, 2)` falla con fracciones de centavo |
| IT03-P1-02 (escala) | Banco `482093.965` → estado `disponible`, diferencia `1.77` | El comparador **redondeaba** el banco con `redondearExcel` en lugar de rechazarlo |
| IT03-P1-02 (identidad) | Banco de **Segunda** contra resultado de **Primera** → diferencia `474379.77` | `InsumoFinanciero` no llevaba contexto; el comparador solo verificaba la naturaleza |
| IT03-P1-03 | — | `huellaContexto` era una concatenación de los insumos del cálculo; no incluía banco, comparación ni fecha TIIE, y no había un contrato de snapshot |
| **Nuevo, durante el correctivo** | Mutar la entrada de un snapshot alteraba `CASOS_DOCUMENTALES` | `contextoDocumental` referencia los fixtures; eran mutables. Lo detectó la prueba N14 |

**Estrategia:** una sola puerta monetaria (`importeMXN`, sobre `validarImporte` de IT02); contexto financiero obligatorio en todo importe bancario; serialización canónica explícita con dos huellas separadas; fixtures congelados. La fórmula de intereses no se tocó.

## B. Código

**Archivos nuevos**

| Archivo | Contenido |
|---|---|
| `src/data/operacion/calculo/canonico.ts` | `canonico()`: serialización con claves ordenadas. Rechaza `undefined`, decimales binarios, funciones y objetos no planos. `fnv1a64()`, `huella()`, `congelar()` |
| `src/data/operacion/calculo/snapshot.ts` | `SnapshotComparativo` (schema 1), `construirSnapshot()` puro e inmutable, `canonicoSnapshot()` |
| `src/data/operacion/calculo/correctivo.test.ts` | N01–N16, P2-01/02/04, inmutabilidad de fixtures y regresión financiera |

**Archivos modificados**

| Archivo | Cambio |
|---|---|
| `src/utils/insumos.ts` | `importeMXN()`: única definición de importe MXN válido (reutiliza `validarImporte`). Validadores defensivos ante valores no textuales de `sessionStorage`. `formatearImporte` y `formatearDiferencia` no formatean entradas inválidas |
| `calculo/tipos.ts` | `ContextoFinanciero`; `InsumoBancario` con `concepto` y `contexto` **obligatorios**; `fechaReferencia`; `ubicacionDocumental`; `MotivoNoComparable`; `Comparacion.motivo` |
| `calculo/motor.ts` | Fechas con `validarFecha` (P2-01). `reglaAplica()` protege el alcance (P2-02). TIIE con fecha obligatoria (P2-04). Huella canónica del cálculo, `motivoIncompatibilidad()` con mensajes específicos, comparador estricto, `consolidar()` con `Cobertura` del capital, `sumaImportes()` que devuelve `null` en vez de lanzar |
| `calculo/contexto.ts` | `bancoDesdeBorrador()` exige contexto. Las huellas de resultados bloqueados ya no quedan vacías. `ubicacionDocumental` en los casos documentales |
| `calculo/documental.ts` | La TIIE lleva su fecha. Los importes del banco llevan concepto y contexto del caso. Fixtures congelados |
| `calculo/reglas.ts`, `calculo/tasas.ts` | Regla, TIIE y sobretasas documentales congeladas |
| `CalculoComparacion.tsx` | `mostrarImporteBanco()`: solo formatea importes válidos ("Formato inválido" / "Sin importe"). Mensaje de capital inválido |
| `ConsolidadoCredito.tsx` | Cobertura del capital (completo / parcial / no disponible, con excluidos nombrados). Totales documentales a prueba de `null` |
| `calculo.test.ts`, `operacionMensual.test.tsx` | Banco de prueba con contexto; capital del consolidado expresado como cobertura; 2 casos de render nuevos |

## C. Matriz de correcciones

| Hallazgo | Causa | Corrección | Archivo | Prueba | Resultado |
|---|---|---|---|---|---|
| IT03-P1-01 | Filtro numérico laxo + `aTexto` que lanza | `cobertura()` valida con `importeMXN`; los inválidos se excluyen y se nombran; `sumaImportes` no lanza | `motor.ts`, `ConsolidadoCredito.tsx` | N01–N05, valor no textual, render "2 de 3 … subtotal parcial $150.00", navegador | Pasa |
| IT03-P1-02 | Redondeo del banco y falta de contexto | `importeMXN` sin redondeo; `motivoIncompatibilidad` (crédito o identidad documental, disposición, periodo, naturaleza, concepto, sin identidad) | `motor.ts`, `tipos.ts`, `contexto.ts`, `documental.ts` | N06–N11, capital como intereses, fechas Estado/banco distintas siguen comparables | Pasa |
| IT03-P1-03 | Huella parcial y sin contrato | `huellaCalculo` canónica (incluye fecha TIIE, ubicación y regla completa); `SnapshotComparativo` con `huellaComparativo` | `canonico.ts`, `snapshot.ts`, `motor.ts` | N12–N16, desactualizado, canonización | Pasa |
| IT03-P2-01 | Fecha solo por patrón | `validarFecha` en el motor | `motor.ts` | 2026-02-30 bloquea | Resuelto |
| IT03-P2-02 | La regla se aplicaba si llegaba en el contexto | `reglaAplica()` exige identidad, hoja y fila del alcance | `motor.ts` | Fila 157, sin ubicación u otra identidad bloquean | Resuelto |
| IT03-P2-03 | Capital sin cobertura | `Cobertura` (válidos, total, ausentes, inválidos, suma, estado) | `motor.ts`, `ConsolidadoCredito.tsx` | N04, N05 | Resuelto |
| IT03-P2-04 | Fecha TIIE fuera del contexto y de la huella | `fechaReferencia` en el insumo TIIE, requisito y huella | `tipos.ts`, `documental.ts`, `motor.ts` | P2-04 | Resuelto (solo con fuente; nunca se deduce del mes) |
| Nuevo | Fixtures documentales mutables | `congelar()` en casos, regla, TIIE y sobretasas | `documental.ts`, `reglas.ts`, `tasas.ts` | "los fixtures documentales no se pueden alterar" | Resuelto |

## D. Resultados financieros

Todos los valores se calculan desde los insumos en cada prueba.

| Caso | Excel | Motor antes (`ce58f74`) | Motor después | Diferencia | Prueba |
|---|---|---|---|---|---|
| 120_Primera f158 · intereses | 482,095.74 | 482,095.74 | 482,095.74 | 0.00 | Pasa |
| 120_Primera · Estado − Banco | +1.78 | +1.78 | +1.78 | 0.00 | Pasa |
| 120_Segunda f155 · intereses | 7,715.97 | 7,715.97 | 7,715.97 | 0.00 | Pasa |
| 120_Segunda · Estado − Banco | 0.00 | 0.00 | 0.00 | 0.00 | Pasa |
| Consolidado intereses Estado / Banco / Diferencia | 489,811.71 / 489,809.93 / +1.78 | Igual | Igual | 0.00 | Pasa |
| Capital solicitado (Q158 + Q155) | 434,750.78 | 434,750.78 | 434,750.78 (cobertura completa, 2 de 2) | 0.00 | Pasa; no es capital verificado |

## E. Resultados QA

**Automatizadas (Vitest):** 328 ejecutadas · 34 nuevas (32 en `correctivo.test.ts` y 2 de render en `operacionMensual.test.tsx`; las existentes se adaptaron al contrato con contexto) · 328 aprobadas · 0 fallidas. TypeScript sin errores. Build correcto.

**Navegador (Playwright local, script en el scratchpad, no versionado; no es una prueba del repositorio)**
- **Escenario exacto del hallazgo:** capturar 100.00 / 1.001 / 50.00 y volver a "Todas".
  - Sin excepción.
  - "2 de 3 importes válidos · subtotal parcial $150.00, no es el total del crédito (formato inválido, excluido: Segunda)".
  - La fila de Segunda dice "Formato inválido".
  - Al volver a Segunda, el borrador conserva `1.001`.
- **Intereses bancarios `100.005` en Primera:** la operación muestra "Formato inválido" y "Comparación no disponible".
- **Caso documental:** sigue dando $482,095.74 y + $1.78.
- **Regresión:** Inicio, Composición, Saldos/pagos, Histórico, Reportes, Inteligencia, Municipal, explorador y detalle cargan.
- **Móvil (390 px):** sin desbordamiento horizontal.
- 0 errores de consola.

**Limitaciones**
- No hay suite E2E versionada.
- No se probó con lector de pantalla.
- La UI no expone el snapshot: es un contrato técnico probado en Vitest, sin persistencia.

## F. Snapshot para IT04

**Estructura (`SnapshotComparativo`, `schemaVersion: 1`, `tipo: 'previsualizacion-tecnica'`)**

| Campo | Contenido | Obligatorio |
|---|---|---|
| `naturaleza`, `contexto` | `naturaleza`, `creditoId`, `identidadDocumentalId`, `disposicion` (clave estable), `periodoOperativo`, `concepto`, `ubicacionDocumental` | Sí (`null` explícito si no aplica) |
| `regla` | `id`, `version`, `formulaExcel`, `baseDias`, `convencionDias`, `tasaIntegrada`, `redondeo` (función, decimales, modo), `alcance`, `estadoVerificacion` | Sí (`null` si no hay regla) |
| `insumosEstado[]` | `id`, `valor`, `unidad`, `fuente`, `referencia`, `estadoFuente`, `fechaReferencia` (TIIE: 2026-05-25) | Sí |
| `resultadoEstado` | `estado` (calculado, bloqueado, error o desactualizado), `valor` (solo si está vigente), `moneda`, `parametros` (pasos), `bloqueos` | Sí |
| `insumosBanco.intereses` / `.capital` | `disponibilidad` (disponible, ausente, inválido o incompatible), `valor` (solo si está disponible y normalizado), `contexto`, `fuente`, `referencia`, `estadoFuente`, `motivo` | Sí |
| `comparacion` | `estado`, `estadoValor`, `bancoValor`, `diferencia`, `signo`, `motivo` | Sí |
| `limitaciones`, `fuentes` | Textos fijos y referencias ordenadas y únicas | Sí |
| `estadoIntegridad` | `elegible` y `motivos`. Elegible = cálculo vigente + comparación disponible + capital no inválido ni incompatible. **No** significa revisado ni aprobado | Sí |
| `huellaCalculo` | Insumos del interés, fecha TIIE, ubicación y regla completa. No incluye datos del banco | Sí |
| `huellaComparativo` | Todo el contenido anterior | Sí |

**Canonicalización (`canonico.ts`)**
- Claves ordenadas; los arreglos conservan su orden.
- Solo admite `null`, booleanos, enteros seguros, cadenas, arreglos y objetos planos. Importes, tasas y fechas van como texto normalizado.
- `undefined` lanza error, así que todo campo debe declararse; `null` significa ausente, y `"0"`/`"0.00"` es un cero real.
- Sin marcas de tiempo ni textos de presentación (lecturas): no alteran la huella.

**Huella**
- `prefijo:fnv1a64:<16 hex>` sobre el texto canónico.
- Es una huella funcional para detectar cambios e idempotencia. **No es firma digital ni evidencia criptográfica.** El texto canónico (`canonicoSnapshot`) es la identidad exacta; IT04 puede usar SHA-256 si requiere resistencia a manipulación.

**Qué genera una huella nueva**
- `huellaCalculo`: saldo, fechas, días de la fuente, TIIE o su fecha, sobretasa, su fuente o referencia, regla o su versión, identidad, disposición, periodo y ubicación.
- `huellaComparativo`: todo lo anterior, más intereses o capital del banco (valor, disponibilidad, contexto, fuente), diferencia, estado o motivo de la comparación.
- Cambiar solo el banco mantiene `huellaCalculo` (no obliga a recalcular) y cambia `huellaComparativo` (N12, N13).

**Inmutabilidad**
- El snapshot se construye con copias de valores primitivos y `congelar()` en profundidad.
- Modificar las entradas después no lo altera (N14).
- Los fixtures documentales también están congelados.

**Pendiente para IT04 (no implementado)**
- Persistencia: guardar `canonicoSnapshot`, `huellaComparativo`, usuario, fecha y decisión.
- Idempotencia por `huellaComparativo`; nueva versión cuando cambie; nunca sobrescribir.
- Correcciones enlazadas a la versión anterior; revisión institucional (`elegible` solo habilita proponerlo).
- Evidencia del aviso bancario (hoy solo se selecciona localmente).
- Decidir si se agrega una huella criptográfica.

## G. Backlog actualizado

**Resueltos:** IT03-P1-01, IT03-P1-02, IT03-P1-03 (contrato y huellas; la persistencia es de IT04), IT03-P2-01, IT03-P2-02, IT03-P2-03, IT03-P2-04 y los fixtures mutables.

**Parciales**
- **P2-04:** la fecha TIIE se incorpora solo cuando la fuente la da (casos documentales). En la operación sigue pendiente porque falta la regla temporal (P2-03).

**Pendientes, sin cambios: no se cierran sin evidencia**

| Tipo | Id | Pendiente |
|---|---|---|
| Defectos técnicos | — | Ninguno abierto conocido en el circuito mensual |
| Dependencias contractuales | P1-05 | Capital independiente |
| Dependencias contractuales | P1-06 | Vigencia de la sobretasa 0.45 |
| Dependencias contractuales | P1-10 | Convención de días por periodo |
| Dependencias contractuales | P2-03 | Regla de fecha TIIE y días hábiles |
| Fuentes documentales | P1-01 | Correspondencias |
| Fuentes documentales | P1-02 | Origen de los valores bancarios |
| Fuentes documentales | P1-03 | Calendario contractual |
| Fuentes documentales | P1-04 | TIIE completa |
| Fuentes documentales | P1-07 | Identidad del crédito real frente al de demostración |
| Fuentes documentales | P1-08 | Matriz de ingeniería inversa |
| Fuentes documentales | P2-05 | Mapeo de BBVA y Santander |
| Validación institucional | P3-03 | Comparativo y convención de signo con Geovanni y Julia |
| Validación institucional | IT04 | Revisión institucional |
| Mejoras UX/UI | U-01 | Longitud de la página en móvil |
| Mejoras UX/UI | U-02 | Agrupar requisitos |
| Mejoras UX/UI | P3-01, P3-02 | Lector de pantalla y pruebas E2E versionadas |

## Restricciones respetadas

- No se modificaron la fórmula, la base 360, la convención de días, la TIIE, la sobretasa ni ningún resultado verificado.
- No se tocaron `seed.ts`, `generate.ts`, `tasas.ts` (de datos), `types.ts` ni `CORRESPONDENCIAS_VALIDADAS`.
- No hay tolerancias, redondeo de datos bancarios, persistencia, backend ni dependencias nuevas.
- No se tocaron módulos fuera del circuito mensual.
- Sin push, merge ni PR.
