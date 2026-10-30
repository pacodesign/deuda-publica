# IT02 · Captura y precarga de insumos mensuales

29 de octubre de 2026 · Rama `feat/operacion-mensual-it02`, creada desde `feat/operacion-mensual-it01` (commit `52cb8743aa5dbc210424abb95c4d28053b46761c`).

**Estado:** implementado en local, en la rama, sin push. Pasan 258 pruebas automatizadas (37 nuevas), el tipado y el build. Los escenarios A–J se recorrieron en navegador. Falta la validación con Geovanni y Julia. No hay aprobación institucional registrada.

## A. Diagnóstico técnico

**Punto de partida**
- Rama `feat/operacion-mensual-it01` en `52cb874`, sincronizada con GitHub y sin trabajo posterior que conservar.
- Arquitectura verificada: React 19, TypeScript, Vite 5, React Router 6 (HashRouter), design system M3 (`@ds`), Tailwind para layout.
- Datos locales `seed → generate`. Memoria de navegación en `sessionStorage`. Pruebas con Vitest.

**Componentes reutilizados**
- Del design system: `Tile`, `BentoGrid`, `TextField` (prefijo, ayuda y error con `aria-invalid`), `Chip`, `Tag`, `Button`.
- Del prototipo: `Expandible`, `InlineNotice`, `DataTable` y el patrón de selector de archivo de la captura municipal.
- De IT01: `disposicionesConRegistro()` y `disposicionesOperativas()`.
- No se agregó ninguna librería de formularios.

**Documentos de ingeniería inversa disponibles en el entorno**

| Documento | Disponible | Uso |
|---|---|---|
| `Archivos deuda pública.zip` (carpeta extraída junto al repo) | Sí | Se leyó, solo en lectura, `Crédito BX.xlsm`: nombres de hoja, encabezado de `120_Primera` y `120_Segunda` (filas 3–17) y filas 18–21 y 157–158 de `120_Primera` para verificar columnas y fórmulas |
| Transcripción de la reunión | Sí (PDF en la carpeta del proyecto) | No se releyó en esta iteración |
| `Ingenieria_inversa_Deuda_Publica_Fase_1.md` | **No encontrado** | Dependencia documental; se usan las evidencias citadas en la instrucción |
| `Matriz_ingenieria_inversa_Deuda_Publica.xlsx` | **No encontrado** | Dependencia documental |

**Verificación propia en `Crédito BX.xlsm`**
- Las hojas se llaman `120_Primera` y `120_Segunda`. El registro del repo (`expediente.ts`) las abrevia como "Primera" y "Segunda".
- Fila 158 (periodo 26 may – 25 jun 2026):
  - `F158` = amortización del banco.
  - `K158` busca la TIIE en `TIIE_28_Banxico` (6.7961).
  - `L158` suma la sobretasa con el nombre definido `nuevasobretasa120` (`'120_Primera'!$D$16`).
  - Q, R, S, U, X, Y y Z no tienen fórmula.
- El encabezado registra:
  - Sobretasa original de 0.58 % (`D15`) y "Nueva Sobretasa" de 0.45 % (`D16`).
  - Las primeras filas usan `$D$15`; las recientes, `nuevasobretasa120`. **No se identificó la fila de cambio ni el convenio.**
- Las fechas reales del crédito (disposición 2014, vencimiento 2034) y su registro SHCP (`P04-0814128`) **no coinciden** con el crédito de demostración `bx-120` del prototipo (2021–2026, `SRPU-BX-120`). Se muestran por separado, sin modificar el seed.

## B. Cambios implementados

**Archivos nuevos**

| Archivo | Responsabilidad |
|---|---|
| `src/utils/insumos.ts` | Validación de formato de importes y fechas sobre texto (sin `Number` ni `Date`), formato de lectura sin redondeo, etiqueta de fecha en español |
| `src/data/operacion/evidencias.ts` | Evidencia documental del encabezado de las hojas de BX 120, con celda de origen. Columnas del calendario de `120_Primera`, marcadas como ejemplo no universal |
| `src/data/operacion/correspondencia.ts` | Estados de correspondencia, estructura `CORRESPONDENCIAS_VALIDADAS` (vacía) y discrepancia conocida de BX 120 |
| `src/data/operacion/insumos.ts` | Adaptador de precarga: `CampoOperativo`, `CampoBancario`, `InsumosDisposicion` y la prioridad de fuentes |
| `src/data/operacion/borrador.ts` | Borrador local en `sessionStorage` por crédito · mes · disposición; solo texto, sin documentos |
| `src/data/operacion/revision.ts` | Resumen de preparación (disponibles, demostración, pendientes, inválidos, avisos de fechas); estado de captura para el panorama |
| `src/components/operacion/PreparacionInsumos.tsx` | Presentación: información base, periodo de intereses, información del banco (+ adicional), documento bancario local y revisión |
| Pruebas | `src/utils/insumos.test.ts`, `src/data/operacion/operacion.test.ts` y 5 casos nuevos en `src/pages/deuda/operacionMensual.test.tsx` |

**Archivos modificados**
- `src/navegacion/operacionMensual.ts`: `DisposicionOperativa` incluye `correspondencia`.
- `src/pages/deuda/OperacionMensual.tsx`:
  - La tabla de disposiciones muestra correspondencia, datos base y datos bancarios del mes.
  - Los chips llevan un icono según la correspondencia.
  - Aviso de discrepancia con el texto requerido.
  - Preparación de insumos al elegir mes y disposición.
  - Mensajes según el estado.
  - La SRPU se marca como demostración.

**Comportamiento**
- **Sin periodo:** "Selecciona el mes y año para preparar los insumos de la operación mensual." No se muestran valores mensuales.
- **Periodo y "Todas":** panorama por disposición con correspondencia, datos base y datos bancarios del mes. No suma ni consolida importes.
- **Disposición individual:** formulario de preparación montado con la clave `crédito|mes|disposición`. Al cambiar cualquiera de los tres se monta otro, así que no se mezclan valores.
- **Importes:**
  - Texto validado: cero permitido, vacío distinto de cero, hasta 2 decimales sin redondear, sin negativos, comas de miles opcionales.
  - El valor no cambia al perder el foco. La lectura formateada aparece como ayuda.
- **Fechas bancarias:**
  - Selector nativo de fecha; el valor interno es `YYYY-MM-DD` y la ayuda lo muestra en español.
  - Nunca reemplazan las del Estado.
  - Se avisa si el inicio es posterior al fin, o si difieren de las del Estado cuando estas existan; esto último hoy no ocurre porque las del Estado están pendientes.
- **Documento bancario:** selección local. Muestra nombre, tipo y tamaño con la etiqueta "Archivo seleccionado localmente". No se sube, no se guarda en el borrador ni se lee.
- **Borrador local:**
  - Se guarda automáticamente al escribir, por clave, con la hora visible y la acción "Descartar borrador local".
  - Sobrevive a cambios de periodo o disposición, a la vuelta al detalle y a la recarga de la pestaña.
  - No hay "Confirmar cálculo" ni "Registrar pago".

## C. Inventario de campos

Leyenda de evidencia:
- **Documental:** celda identificada en un Excel del área, no validada por SAFIN.
- **Demostración:** seed del prototipo.
- **Ninguna:** sin fuente.

Ningún campo está confirmado por SAFIN.

### Identificación y contexto

| Campo | Fuente | Precargado | Editable | Evidencia | Estado | Observaciones |
|---|---|---|---|---|---|---|
| Banco | Crédito seleccionado | Sí | No | Demostración | Disponible | Relación `credito.acreedor` |
| Crédito | Crédito seleccionado | Sí | No | Demostración | Disponible | |
| Mes operativo | Selector IT01 (`?mes=`) | — | Selector | — | Selección del usuario | No equivale al periodo de intereses |
| Disposición | Selección IT01 (`?disposicion=`) | — | Selector | Documental (hoja) o demostración | Según correspondencia | Ver P1 |
| Referencia (SRPU) del contexto | Seed | Sí | No | Demostración | Demostración | El archivo registra `P04-0814128` para BX 120 |

### Datos maestros (por disposición)

| Campo | Fuente | Precargado | Editable | Evidencia | Estado | Observaciones |
|---|---|---|---|---|---|---|
| Registro SHCP | `120_Primera`/`120_Segunda` G3 · seed para el resto | Sí | No | Documental (BX 120) / demostración | Archivo fuente / demostración | |
| Monto dispuesto | D9 · seed | Sí | No | Documental (BX 120) / demostración | Archivo fuente / demostración / pendiente | Nunca se toma de otra disposición |
| Fecha de disposición | G7 · seed | Sí | No | Documental / demostración | Ídem | |
| Tasa de referencia | D14 · seed | Sí | No | Documental / demostración | Ídem; cupón cero: no aplica | |
| Sobretasa original / contractual | D15 · seed (primera versión del historial) | Sí | No | Documental / demostración | Ídem | |
| Nueva sobretasa | D16 | Sí (solo BX 120) | No | Documental | **Pendiente de definición** | Sin fecha de vigencia ni convenio |
| Calendario de amortización | D10:D13 (encabezado) | Resumen | No | Documental (BX 120) | Archivo fuente; tabla por periodo no importada | Prototipo: pendiente (pagos lineales de demostración, no contractuales) |
| Fecha de vencimiento | G9 · seed | Sí | No | Documental / demostración | Ídem | |
| Datos maestros de disposiciones solo en archivo sin evidencia leída (p. ej. BBVA Cuarta–Novena) | — | No | No | Ninguna | Pendiente de fuente | No se inventan |

### Variables del periodo (Estado)

| Campo | Fuente candidata | Precargado | Editable | Evidencia | Estado | Observaciones |
|---|---|---|---|---|---|---|
| Inicio del periodo de intereses | Calendario contractual (col. G en 120_Primera) | No | No | Ninguna para el periodo | Pendiente de fuente | "Pendiente de calendario contractual"; no se deriva del día 1 |
| Fin del periodo de intereses | Col. H | No | No | Ninguna | Pendiente de fuente | No se deriva del último día |
| Fecha de referencia TIIE | Regla temporal (col. J, fórmula por día de la semana) | No | No | Ninguna | Pendiente de definición | |
| TIIE de referencia | Tabla `TIIE_28_Banxico` (col. K) | No | No | Ninguna | Pendiente de fuente | La serie `TIIE_MENSUAL` del prototipo es ilustrativa y no se usa |
| Saldo inicial (Estado) | Registro anterior (col. M) | No | No | Ninguna | Pendiente de fuente | El saldo simulado al corte no es saldo validado |
| Fecha prevista de pago | Col. C/E | No | No | Ninguna | Pendiente de fuente | |

### Información bancaria (captura)

| Campo | Evidencia (120_Primera) | Precargado | Editable | Obligatoriedad | Estado | Observaciones |
|---|---|---|---|---|---|---|
| Amortización solicitada | Q, sin fórmula | No | Sí (importe) | Principal · por confirmar | Capturado en borrador / vacío | Visible siempre |
| Intereses solicitados | Z, sin fórmula | No | Sí (importe) | Principal · por confirmar | Ídem | Visible siempre |
| Inicio del periodo (banco) | R | No | Sí (fecha) | Condicional | Ídem | En "Información bancaria adicional" |
| Fin del periodo (banco) | S | No | Sí (fecha) | Condicional | Ídem | |
| Fecha TIIE (banco) | U | No | Sí (fecha) | Condicional | Ídem | |
| Saldo inicial (banco) | X | No | Sí (importe) | Condicional | Ídem | |
| Saldo final (banco) | Y | No | Sí (importe) | Condicional | Ídem | |
| Aviso bancario | PDF de solicitud de pago (`Solicitudes de pago Deuda Directa/`) | No | Selección local | Por definir | Solo selección local | No se almacena ni se lee |

### Pendientes de definición (no agregados como campos)

- Motivo de ajustes excepcionales.
- Origen exacto de los valores bancarios.
- Criterio de obligatoriedad de los saldos.
- Campos particulares de otros bancos.

No hay evidencia suficiente para convertirlos en campos.

## D. Validación

**Automatizadas (Vitest): 258 en total, 37 nuevas**
- Importes:
  - Válidos: `0`, `0.01`, `100.50`, comas de miles.
  - Vacío distinto de cero.
  - Inválidos: texto, más de 2 decimales sin redondear, negativos.
- Fechas inexistentes y bisiestos; formato sin corrimiento de zona horaria.
- Correspondencias:
  - Ninguna validada.
  - BX 120: Primera y Segunda solo en archivo; Única solo en demostración.
  - BBVA: Primera coincide por nombre; Séptima solo en archivo.
- Precarga:
  - BX 120 Primera usa el archivo con celdas y nunca valores de Única.
  - Única solo con datos de demostración.
  - BBVA Séptima solo con pendientes.
  - Las variables del periodo siempre quedan pendientes.
  - No hay campos de resultados.
- Borrador separado por mes y disposición; vacíos descartados; "descartar".
- Revisión: conteos, inválidos, aviso de fechas, "no listo para cálculo".
- Render de los escenarios A, B, D, F y J.

**Revisión en navegador (Playwright, local)**
- **G (navegación):** Inicio → BX 120 → Operación mensual → junio 2026 → Primera → captura → volver al detalle → reentrada. Conserva mes, disposición y borrador, también tras recargar.
- **E (importes):** cada entrada muestra la validación esperada. El valor se conserva al perder el foco.
- **C (periodo):** el importe de junio no aparece en julio, se recupera al volver a junio y no aparece en Segunda.
- **Panorama:** "Borrador: 1 de 7 campos" solo en Primera.
- **Fechas:** inicio posterior al fin muestra "Fechas a revisar".
- **Documento:** se muestra "Archivo seleccionado localmente" y no queda en `sessionStorage`.
- **I (accesibilidad y responsive):**
  - Teclado: se llega con Tab al campo de amortización y se escribe en él; el foco se ve como borde de 2 px.
  - Tablet (820 px) y móvil (390 px) sin desbordamiento horizontal.
- **H (regresión):** Inicio, explorador, detalle de crédito y de disposición, Histórico, Composición, Inteligencia, Reportes y Saldos/pagos cargan sin errores.
- 0 errores de consola.

**Limitaciones**
- No hubo prueba con lector de pantalla.
- La revisión en navegador es un script local, no una suite versionada (P3).
- En móvil la página es larga.
- El selector nativo de fecha depende del idioma del navegador; la ayuda siempre muestra la fecha en español.

## E. Backlog

| Id | Descripción | Evidencia | Impacto | Prioridad | Dependencia | Iteración | Valida |
|---|---|---|---|---|---|---|---|
| P1-01 | Correspondencia real de disposiciones de BX 120 (archivo: Primera, Segunda; prototipo: Única) y de créditos con diferencias (BBVA, Santander) | `expediente.ts`, hojas de `Crédito BX.xlsm` | **Bloquea IT03** para esas disposiciones | P1 | `CORRESPONDENCIAS_VALIDADAS` | IT03 (antes del motor) | Geovanni |
| P1-02 | Origen de los valores bancarios (Q, R, S, U, X, Y, Z sin fórmula): ¿captura, copia del aviso PDF o importación? | Fila 158 de 120_Primera | Define la captura o importación | P1 | Aviso bancario de muestra | IT03/IT04 | Geovanni, Julia |
| P1-03 | Fuente del calendario contractual del periodo de intereses (inicio, fin, fecha de pago) por crédito | Cols. C, E, G, H; ej. 26 may – 25 jun 2026 | **Bloquea IT03** | P1 | Importar el calendario por fila o el contrato | IT03 | Geovanni |
| P1-04 | Fuente y vigencia de la TIIE (tabla `TIIE_28_Banxico`, `TIIE_28_Días_Banxico.xlsx`) y regla de fecha de referencia (col. J) | K158 = 6.7961; fórmula de J por día de la semana | **Bloquea IT03** | P1 | Incorporar la tabla TIIE con fecha | IT03 | Geovanni |
| P1-05 | Cálculo independiente de capital: F (amortización del Estado) toma la amortización del banco | F158 | Sin esto, el capital solo se compara contra sí mismo | P1 | Tabla contractual (amortización creciente 1.1 %) | IT03+ | Geovanni, Julia |
| P1-06 | Vigencia de la "Nueva Sobretasa" 0.45 % (D16) frente a 0.58 % (D15) y su convenio | Filas 18–21 usan `$D$15`; fila 158 usa `nuevasobretasa120` | **Bloquea IT03** (tasa integrada) | P1 | Convenio modificatorio | IT03 | Geovanni |
| P1-07 | Identidad del crédito de demostración `bx-120` frente al crédito real (fechas, monto y registro distintos) | Encabezado del archivo vs seed | Riesgo de confundir demo con real | P1 | Decisión: reemplazar el seed o mantener la separación | Por decidir | Paco, Geovanni |
| P1-08 | Documentos `Ingenieria_inversa_..._Fase_1.md` y `Matriz_...xlsx` no disponibles en el entorno | Búsqueda en la carpeta del proyecto | Contraste incompleto | P1 | Compartir los archivos | IT03 | Paco |
| P2-01 | Periodos disponibles para operar: hoy contratación → vencimiento del seed | `aniosOperativos()` | Con el crédito real, 2014–2034 | P2 | P1-07 | IT03 | Geovanni |
| P2-02 | Vigencia de disposiciones por periodo | Sin regla | No se afirma cuáles intervienen | P2 | Contratos | IT03 | Geovanni |
| P2-03 | Reglas de excepciones de fechas (día hábil, diciembre: col. E) | Fórmula E158 | Fecha de pago | P2 | — | IT03 | Geovanni |
| P2-04 | Obligatoriedad de amortización, intereses y saldos bancarios | Sin regla | Hoy no se impone | P2 | — | IT03 | Geovanni, Julia |
| P2-05 | Desplazamiento de columnas en otros libros (BBVA Segunda) | Instrucción IT02 | No se generalizan columnas | P2 | Revisar encabezados | IT03 | Equipo |
| P2-06 | Almacenamiento real de avisos bancarios | Sin backend | Hoy solo selección local | P2 | Infraestructura | Posterior | SAFIN TI |
| P3-01 | Pruebas con lector de pantalla | — | Accesibilidad | P3 | — | IT03 | Equipo |
| P3-02 | Pruebas de navegador versionadas y reproducibles | Script local | Evidencia | P3 | Agregar Playwright al repo | IT03 | Equipo |
| P3-03 | Validación institucional de la experiencia | — | Adopción | P3 | Sesión con usuarios | IT03 | Geovanni, Julia |

## F. Handoff para IT03 · contrato de datos

El motor recibirá, por crédito · mes · disposición:

```ts
// src/data/operacion/insumos.ts + borrador.ts
interface InsumosDisposicion {
  creditoId: string                 // identidad del crédito (modelo existente)
  mes: string                       // mes operativo 'YYYY-MM' (no es el periodo de intereses)
  disposicion: { clave; numero; enArchivo; disposicionId | null }
  correspondencia: 'identificada' | 'solo-archivo' | 'solo-prototipo' | 'pendiente-validacion'
  evidencia: EvidenciaHoja | null   // hoja y celdas del archivo fuente, si se leyó
  base: CampoOperativo[]            // datos maestros
  periodo: CampoOperativo[]         // variables del periodo del Estado
}
interface CampoOperativo { id; etiqueta; tipo; valor: string | null; fuente; referencia; estado; editable: false; motivoPendiente }
// Información bancaria: leerBorrador(claveBorrador(creditoId, mes, clave)).valores
//   → texto tal como se capturó; validar con validarImporte / validarFecha antes de usar.
// Revisión: resumenPreparacion(insumos, valores) → pendientes, inválidos, listoParaCalculo.
```

**Reglas para el motor**
- Calcular solo si `correspondencia === 'identificada'` y ningún campo del periodo está pendiente. Hoy `listoParaCalculo` siempre es `false`.
- Usar solo campos con estado `disponible-con-fuente` o capturados válidos. Los de estado `demostracion` no deben alimentar un resultado presentado como real.
- Los importes llegan como texto decimal. La aritmética debe hacerse en unidades menores (centavos enteros) o con decimal seguro, no con `Number`.
- No escribir sobre los campos del Estado con los del banco. Las diferencias de fechas se revisan en IT03.

## G. Restricciones

- Se conserva toda la navegación de IT01. No se modificaron `seed.ts`, `generate.ts`, `tasas.ts` ni `types.ts`, ni cifras globales, saldos ni series.
- No hay motor de intereses, fórmulas de amortización, diferencias, consolidaciones, resultados calculados ni registros.
- No hay backend, OCR ni lectura de documentos.
- No se tocaron Inteligencia, Municipios ni Reportes.
- Sin push, merge ni PR.
