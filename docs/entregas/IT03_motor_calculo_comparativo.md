# IT03 · Motor de cálculo y comparativo bancario

29 de octubre de 2026 · Rama `feat/operacion-mensual-it03`, creada desde `feat/operacion-mensual-it02` (commit `08e49ee1e7b26288db2c05f5ef91e34f2fca3856`).

**Estado**
- Implementado en local, sin push.
- Pruebas: 294 automatizadas en total (36 nuevas); tipado y build correctos.
- Navegador: revisión con Playwright en local.
- El caso documental Banamex 120 / junio 2026 se reproduce al centavo en sus dos disposiciones.
- La operación del crédito de demostración queda **bloqueada**, con motivos explícitos.
- No hay aprobación institucional.

## A. Diagnóstico del repositorio

**Punto de partida y arquitectura**
- Rama `feat/operacion-mensual-it02` en `08e49ee`, sincronizada con GitHub y sin trabajo posterior. IT02 completa.
- Arquitectura confirmada:
  - React 19, TypeScript (target ES2022, admite `BigInt`), Vite 5, React Router 6 (HashRouter).
  - Design system M3 (`@ds`), Tailwind, datos locales en `src/data`, `sessionStorage` y Vitest.
- No existía una capa de dominio aparte. Se siguió la convención del repo: lógica pura en `src/data/operacion/` y presentación en `src/components/operacion/`.

**Reutilizado**
- `InsumosDisposicion`, `disposicionesOperativas` y el borrador de IT02.
- `Tile`, `Tag`, `Button`, `Expandible`, `InlineNotice` y `formatearImporte`.

**Documentos disponibles**

| Documento | Estado | Uso |
|---|---|---|
| `Crédito BX.xlsm` | Disponible (carpeta "Archivos deuda pública") | Lectura directa, solo lectura, de fórmulas y valores (ver B y D) |
| `TIIE_28_Días_Banxico.xlsx` | Disponible, no se abrió | Se usó la tabla `TIIE_28_Banxico` interna de `Crédito BX.xlsm` (hoja TIIE, A1:B3189), que es la que consulta la fórmula |
| Solicitudes de pago de junio 2026 (PDF, Banamex 120) | Disponibles (`06. SOLIC PAGO BX JUN FIN 9.pdf`), no se leyeron | Los importes bancarios se toman del Excel (Q, Z) |
| `Crédito BBVA.xlsm`, `Crédito Santander.xlsm` | No se revisaron | Sin mapeo: quedan "pendiente de mapear" |
| `Ingenieria_inversa_..._Fase_1.md`, `Matriz_...xlsx` | **No encontrados** | Limitación de verificación (P1-08) |

**Verificado directamente en el Excel**
- **Fila 158 de `120_Primera`:**
  - Intereses: `O158 = ROUND(M*((L/360)*I),2)`.
  - Tasa integrada: `L158 = K/100 + nuevasobretasa120`, donde `nuevasobretasa120 = '120_Primera'!$D$16` = 0.0045.
  - Días: `I158 = H − (G − 1)` = 31.
  - TIIE: `K158 = INDEX/MATCH(J158, TIIE_28_Banxico)` = 6.7961, con fecha 2026-05-25 en `TIIE!A3116:B3116`.
  - Capital: `F158 = [Amortización (Banco)]`.
- **Fila 155 de `120_Segunda`:** mismas fórmulas, saldo `M155` 1,236,594.37, `O155` 7,715.97, `Z155` 7,715.97, `Q155` 6,848.60.
- **Hallazgos nuevos:**
  - En el mismo libro conviven dos convenciones de días: `I18 = H − G` (primera fila) e `I158 = H − (G − 1)`.
  - Las primeras filas usan `$D$15` (sobretasa 0.58) y las recientes `nuevasobretasa120` (0.45).
  - El banco inicia el periodo el 25 de mayo (`R158`) y el Estado el 26 (`G158`); ambos cuentan 31 días con fórmulas distintas (`T = S − R`).

## B. Inventario de reglas financieras

| Regla | Crédito | Disposición | Periodo | Fórmula | Fuente | Verificada | Implementada | Limitaciones |
|---|---|---|---|---|---|---|---|---|
| `intereses-ordinarios-bx120` v1 | Identidad documental `banamex-120-p04-0814128` (**no** el `bx-120` del seed) | 120_Primera | Fila 158 (jun 2026) | `ROUND(Saldo × ((TIIE/100 + sobretasa/100) / 360 × días), 2)`; días = H − (G − 1) | Crédito BX.xlsm / 120_Primera / O158, L158, I158 | Sí, en el archivo | Sí | Solo esa fila; base 360 y convención de días no son globales |
| Ídem | Ídem | 120_Segunda | Fila 155 (jun 2026) | Ídem | 120_Segunda / O155, L155, I155 | Sí | Sí | Solo esa fila |
| Intereses de otras filas, hojas o créditos | — | — | — | — | — | No | No (bloqueado) | Convención de días y sobretasa varían por fila |
| Capital independiente | — | — | — | No existe: F = Q | F158 | — | No | P1-05 |
| Comparación Estado − Banco | Cualquiera con resultado propio y banco compatible | — | Mismo | Diferencia exacta al centavo, sin tolerancia | — | Convención de la instrucción | Sí | Solo intereses ordinarios |

## C. Implementación técnica

**Archivos nuevos en `src/data/operacion/calculo/`**

| Archivo | Responsabilidad |
|---|---|
| `decimal.ts` | Racionales exactos con `BigInt`. `redondearExcel` aplica ROUND con mitad lejos de cero, una sola vez y al final. Sin punto flotante en ningún paso |
| `dias.ts` | Conteo de días con aritmética entera (sin `Date`). Convenciones explícitas por regla |
| `tipos.ts` | `InsumoFinanciero` (valor decimal, unidad, fuente, referencia, estado de fuente), `ReglaFinanciera`, `ContextoCalculo`, `Requisito`, `ResultadoCalculo` (calculado, bloqueado o error, con huella), `Comparacion` |
| `identidades.ts` | Identidad documental de Banamex 120 separada del crédito `bx-120`, con correspondencia `no-confirmada` y sus diferencias |
| `reglas.ts` | Registro de reglas verificadas con alcance cerrado (identidad, hoja, filas); `reglaPara()` |
| `tasas.ts` | `resolverTiie()` devuelve: encontrada, fecha no disponible, pendiente, fuente no validada o demostrativa no permitida. `resolverSobretasa()` resuelve por fila documentada, sin vigencia universal |
| `documental.ts` | Casos documentales con cada insumo ligado a su celda; resultado esperado del archivo; banco documental |
| `motor.ts` | Funciones puras: `requisitosIntereses`, `calcularIntereses`, `huellaContexto`/`resultadoVigente`, `compararIntereses`, `consolidar`, `sumaImportes` |
| `contexto.ts` | Resolución de contexto documental u operativo y `evaluarOperacion()` por capas |
| `calculo.test.ts` | 32 pruebas financieras (1 a 13 de la instrucción, más mapeo contextual) |

**Interfaz nueva**
- `src/components/operacion/CalculoComparacion.tsx`:
  - Sección "Cálculo y comparación", después de la revisión de insumos: revisión previa, comparativo y aviso "Previsualización no registrada".
  - Caso documental de referencia: insumos con su celda, "Calcular intereses", resultado contra el archivo, comparativo y "Ver detalle del cálculo".
- `src/components/operacion/ConsolidadoCredito.tsx`: consolidado de la operación (sin total si nada se calculó) y consolidado documental, con el total del Excel y el reproducido por el motor en filas separadas.

**Archivos modificados**
- `evidencias.ts`: mapeo contextual `mapeoEvidencia(crédito, disposición, campo)`, que corrige el hallazgo IT02-06. Las columnas de BX 120 ya no se exportan como tabla universal.
- `insumos.ts`: los campos bancarios llevan `campoCalendario`; la evidencia se resuelve por contexto.
- `revision.ts`: `listoParaCalculo` ahora proviene de `evaluarOperacion` y no solo de correspondencia y periodo.
- `PreparacionInsumos.tsx`: origen contextual ("Referencia de origen pendiente de mapear." fuera de BX 120) e integración del cálculo.
- `OperacionMensual.tsx`: consolidado en "Todas" con mes elegido y textos actualizados.
- `utils/insumos.ts`: `formatearDiferencia` con signo explícito (`+ $1.78`, `− $0.26`, `$0.00`).
- Pruebas de página: dos aserciones de IT01 e IT02 que exigían "sin Diferencia" o "sin importes" se adaptaron a IT03. Siguen verificando que BBVA no muestra importes ni pago total, confirmación o registro. Se agregaron 4 casos de render.

**Precisión**

| Aspecto | Criterio |
|---|---|
| Representación | Importes en texto decimal en la frontera; racionales exactos dentro |
| Escala de tasas | TIIE en % anual dividida entre 100; sobretasa en puntos porcentuales dividida entre 100 (0.45 pp = 0.0045) |
| Redondeo | Sin redondeo intermedio; un solo ROUND(…, 2), mitad lejos de cero, igual que Excel |
| Diferencia frente a Excel | Excel calcula en binario y luego redondea; solo podría diferir a menos de ~1e-9 de medio centavo. Los casos reales quedan en 0.989 y 0.446 de centavo, lejos del límite |

## D. Reproducción financiera

| Caso | Insumos | Excel | Motor | Diferencia motor − Excel | Prueba |
|---|---|---|---|---|---|
| BX 120 / 120_Primera / fila 158 | Saldo 77,262,681.62 (M158) · TIIE 6.7961 % (TIIE!B3116) · sobretasa 0.45 pp (D16) · 31 días (I158) · base 360 | 482,095.74 (O158) | 482,095.74 | 0.00 | Pasa |
| BX 120 / 120_Segunda / fila 155 | Saldo 1,236,594.37 (M155) · TIIE 6.7961 % · 0.45 pp · 31 días (I155) · base 360 | 7,715.97 (O155) | 7,715.97 | 0.00 | Pasa |
| Comparación Primera | Estado 482,095.74 · Banco 482,093.96 (Z158) | AC158 = 1.78 | + 1.78 | 0.00 | Pasa |
| Comparación Segunda | 7,715.97 · 7,715.97 (Z155) | AC155 = 0 | 0.00 | 0.00 | Pasa |
| Consolidado intereses | Ambas filas | 489,811.71 / 489,809.93 / +1.78 | 489,811.71 / 489,809.93 / +1.78 | 0.00 | Pasa |
| Capital bancario | Q158 + Q155 | 434,750.78 | Suma documental 434,750.78 (no es un recálculo) | — | Pasa |

## E. Estados operativos

**Casos que pueden calcular**
- Solo los casos documentales de la regla verificada: identidad documental Banamex 120, junio 2026, Primera y Segunda.

**Casos bloqueados (toda operación del prototipo, en cualquier crédito y mes)**
- El crédito del prototipo no está confirmado como identidad documental (P1-07).
- La disposición no tiene correspondencia validada (P1-01).
- Sin regla verificada, saldo inicial del periodo, fechas del periodo, convención de días, TIIE fechada documental ni sobretasa aplicable (P1-03, P1-04, P1-06).

**Otros comportamientos**
- **Capital:** siempre "pendiente de regla contractual"; el capital del banco se muestra como dato.
- **Comparabilidad:** sin resultado propio, la comparación no está disponible aunque el banco esté capturado.
- **Datos inválidos:** se reportan en integridad y no se usan.
- **Resultado desactualizado:**
  - El resultado guarda la huella de sus insumos; si cambian, se marca "Resultado desactualizado" y no se muestra como vigente.
  - Al cambiar de crédito, mes o disposición, la sección se vuelve a montar y el resultado anterior se descarta.

**Estados de interfaz cubiertos**
- Sin periodo; sin disposición, que muestra el consolidado.
- Insumos incompletos o pendientes: regla, fuente o correspondencia.
- Dato de demostración; caso documental.
- Cálculo bloqueado, habilitado o ejecutado; resultado desactualizado.
- Comparación pendiente o disponible; diferencia cero o distinta de cero.
- Consolidado parcial o no disponible; error de cálculo controlado.

## F. Evidencia QA

**Automatizadas (Vitest): 294 en total, 36 nuevas**
- Reproducción de O158 y O155.
- Conversión de porcentaje y puntos porcentuales; convención de días (31 contra 30).
- Alcance de la regla.
- Diferencias +1.78, 0.00 y −0.26.
- Bancos inválidos, de demostración o de otra naturaleza.
- ROUND en el límite del medio centavo: 0.005, 2.675, −0.005, 1.0049999999.
- Suma exacta: 0.1 + 0.2.
- Bloqueos por TIIE, saldo, días contradictorios y correspondencia; TIIE ilustrativa rechazada.
- Sobretasa solo por fila.
- No se mezcla demostración con el caso documental.
- Capital sin validación.
- Invalidación por cambio de saldo, tasa, periodo o disposición.
- Consolidado completo, parcial, vacío y con mezclas rechazadas.
- Mapeo contextual.
- Render de páginas: bloqueo, caso documental, BBVA sin columnas de Banamex, julio sin caso, totales del consolidado.

**Revisión en navegador (Playwright local)**
- **BX 120 · junio · Primera:** captura bancaria en la operación, que sigue bloqueada. "Calcular intereses" (accionado con teclado) da $482,095.74 y "el motor coincide al centavo"; diferencia + $1.78; capital "No verificable"; el detalle muestra 7.2461 %.
- **Segunda:** no arrastra el resultado de Primera; da $7,715.97.
- **Julio:** sin caso documental.
- **Consolidado:** "0 de 3 disposiciones calculadas"; totales del Excel y del motor por separado.
- **BBVA:** 8 avisos "pendiente de mapear" y ninguna mención a 120_Primera.
- **Regresión:** Inicio, Composición, Saldos/pagos, Histórico, Reportes, Inteligencia, Municipal, explorador y detalles cargan.
- **Responsive:** tablet (820 px) y móvil (390 px) sin desbordamiento horizontal; las tablas de comparativo se desplazan dentro de su contenedor.
- 0 errores de consola.

**Limitaciones**
- Sin lector de pantalla.
- Sin verificación de contraste con herramienta.
- El script de navegador no está versionado (P3-02).
- El estado "Resultado desactualizado" se probó en el motor. En la interfaz los insumos documentales son fijos y la operación está bloqueada, así que no hay un caso real que lo dispare en pantalla.

## G. Backlog actualizado

**1. Defectos técnicos**

| Id | Descripción | Estado | Iteración |
|---|---|---|---|
| IT02-06 | Columnas de BX 120 usadas como evidencia en cualquier crédito | **Resuelto** (mapeo contextual) | IT03 |
| P1-09 | `listoParaCalculo` podía dar falsos positivos | **Resuelto** (`evaluarOperacion`) | IT03 |

**2. Reglas financieras pendientes**

| Id | Descripción | Evidencia | Impacto | Prioridad | Estado | Dependencia | Siguiente | Valida |
|---|---|---|---|---|---|---|---|---|
| P1-05 | Capital independiente: F = Q | F158, F155 | Sin validación de capital | P1 | Abierto | Tabla contractual (amortización creciente 1.1 %) | IT04+ | Geovanni, Julia |
| P1-06 | Vigencia de la nueva sobretasa 0.45 frente a 0.58 | D15, D16; filas 18–21 contra 157–158 | Bloquea otros periodos | P1 | Abierto | Convenio modificatorio | IT04 | Geovanni |
| P1-10 | Convención de días por periodo (H − G en la fila 18, H − (G − 1) en la 158) | I18, I158 | Bloquea extrapolar la regla | P1 | Abierto, **nuevo** | Contrato | IT04 | Geovanni |
| P2-03 | Regla de fecha TIIE y días hábiles (columnas E y J) | Fórmulas E y J | Fechas del periodo | P2 | Abierto | — | IT04 | Geovanni |

**3. Fuentes de información faltantes**

| Id | Descripción | Impacto | Prioridad | Estado | Valida |
|---|---|---|---|---|---|
| P1-01 | Correspondencia real de disposiciones | Bloquea la operación | P1 | Abierto (`CORRESPONDENCIAS_VALIDADAS` vacía) | Geovanni |
| P1-02 | Origen de los valores bancarios (Q, R, S, U, X, Y, Z sin fórmula; PDF de solicitud) | Captura o importación | P1 | Abierto | Geovanni, Julia |
| P1-03 | Calendario contractual por crédito (importar filas) | Bloquea la operación | P1 | Abierto | Geovanni |
| P1-04 | TIIE fechada completa: solo se incorporó 2026-05-25 | Bloquea otros periodos | P1 | Abierto | Geovanni |
| P1-07 | Identidad del crédito real frente al de demostración | Bloquea la operación | P1 | Abierto; separado explícitamente en `identidades.ts` | Paco, Geovanni |
| P1-08 | Matriz y documento de ingeniería inversa no disponibles | Contraste incompleto | P1 | Abierto | Paco |
| P2-05 | Mapeo de BBVA y Santander (columnas desplazadas) | Trazabilidad | P2 | Abierto | Equipo |
| P2-06 | Almacenamiento de avisos bancarios | Evidencia | P2 | Abierto | SAFIN TI |

**4. Validaciones institucionales**
- **P3-03:** validar con Geovanni y Julia el comparativo, la convención de signo (Estado − Banco) y los términos neutrales. Abierto.
- **IT04:** revisión institucional del cálculo (estado `revisionInstitucional: 'no-disponible'`).

**5. Mejoras UX/UI**
- **U-01:** en móvil, la página de una disposición es muy larga. Valorar plegar insumos o el caso documental.
- **U-02:** la revisión previa lista 8 requisitos; agrupar los que dependen de una misma decisión, como identidad y correspondencia.
- **P3-01 y P3-02:** lector de pantalla y pruebas E2E versionadas.

## H. Handoff para IT04

La estructura que podrá registrarse después de la revisión es `ResultadoCalculo` (calculado) con `Comparacion`:

```ts
{
  estado: 'calculado', concepto: 'intereses-ordinarios', naturaleza: 'documental' | 'operacion',
  valor: '482095.74', moneda: 'MXN',
  contexto: { creditoId, identidadDocumentalId, disposicion, periodoOperativo },
  regla: { id, version, formulaExcel, baseDias, convencionDias, redondeo, alcance, evidencia },
  insumos: InsumoFinanciero[],        // valor, unidad, fuente, referencia (celda), estadoFuente
  pasos: PasoCalculo[],               // explicación reproducible
  huella: string,                     // identifica los insumos exactos usados
}
Comparacion { estadoValor, bancoValor, diferencia (Estado − Banco), signo, lectura, origenBanco, limitaciones }
```

**Para IT04, sin implementarse ahora**
- **Registro del cálculo revisado:** guardar `ResultadoCalculo` y `Comparacion`, más usuario, fecha y decisión. La huella sirve de clave de idempotencia.
- **Historial y versionado:** una versión nueva cuando cambie la huella o `regla.version`; nunca sobrescribir.
- **Evidencias:** enlazar `insumos[].referencia` y el aviso bancario. Hoy el aviso solo se selecciona localmente.
- **Correcciones:** registrar el insumo corregido y su nueva fuente; recalcular con el motor; conservar la versión anterior.
- **Revisión institucional:** pasar de `'no-disponible'` a estados de revisión por un usuario autorizado.

## Restricciones respetadas

- No se modificaron `seed.ts`, `generate.ts`, `tasas.ts`, `types.ts` ni `CORRESPONDENCIAS_VALIDADAS`.
- No se inventaron fórmulas, tasas ni correspondencias.
- No se calcula capital, no hay tolerancias y la TIIE ilustrativa no se usa.
- No hay registro, confirmación, autorización, pago, cierre, backend ni OCR.
- IT01 e IT02 se conservan; no se tocaron otros módulos.
- Sin push, merge ni PR.
