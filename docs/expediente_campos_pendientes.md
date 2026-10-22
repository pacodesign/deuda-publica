# Expediente del crédito · campos y documentos pendientes

Actualizado: 22 de octubre de 2026 · Rama `feat/deuda-iteracion-C` · Fuente en código: `src/data/expediente.ts` (`camposExpediente`, `documentosDe`).

En el detalle de cada financiamiento, todo campo sin fuente se muestra como **"Pendiente de información"**. Ningún valor ni vínculo se inventa. Cada dato indica su **origen**:

| Origen | Significado |
|---|---|
| Archivo fuente | Estructura tomada de los Excel del área (solo nombres de hoja; sin importes). |
| Prototipo (demostración) | Dato del seed de demostración: se debe confirmar contra el contrato. |
| Derivado del prototipo | Calculado a partir de pagos o fechas de demostración. |
| Sin fuente | Pendiente de información. |

## 1. Campos pendientes de información (todos los créditos)

| Sección | Campo | Documento o fuente que lo completa |
|---|---|---|
| Identificación | Deudor u obligado | Contrato de crédito (F9) |
| Identificación | Cuenta bancaria de pago | Contrato o instrucción de pago. **Dato restringido:** definir quién puede verlo |
| Identificación | Banco de la cuenta de pago | Instrucción de pago o contrato de fideicomiso |
| Montos y fechas | Monto por disponer | Monto contratado según el contrato |
| Amortización | Esquema de amortización contractual | Tabla de amortización del contrato |
| Amortización | Periodo de gracia | Contrato de crédito |
| Tasas | Convención de cálculo de intereses | Contrato (p. ej. días naturales / 360); el prototipo usa tasa anual / 12 |
| Tasas | Fecha de determinación de la tasa | Contrato de crédito |
| Registros | Fecha de inscripción RPU | Constancia del Registro Público Único |
| Registros | Inscripción en el registro estatal | Registro de obligaciones del Estado |
| Registros | Decreto de autorización | Decreto del Congreso del Estado |
| Condiciones contractuales | Fuente de pago | Contrato o fideicomiso |
| Condiciones contractuales | Porcentaje afectado | Contrato o decreto |
| Condiciones contractuales | Garantía o mecanismo de pago | Contrato de fideicomiso o mandato |
| Condiciones contractuales | Destino de los recursos | Contrato y decreto |
| Condiciones contractuales | Comisiones pactadas | Contrato de crédito |
| Condiciones contractuales | Obligaciones de hacer y no hacer | Contrato de crédito |
| Condiciones contractuales | Causales de vencimiento anticipado | Contrato de crédito |
| Condiciones contractuales | Calificación crediticia requerida | Contrato (cláusula de ajuste de sobretasa, si existe) |

**Total: 19 campos por crédito.** Además, saldo, capital amortizado y tasa vigente quedan pendientes cuando el periodo elegido no tiene corte.

## 2. Campos con valor de demostración que deben confirmarse

| Campo | Origen actual | Qué confirmar |
|---|---|---|
| Acreedor, tipo de financiamiento | Prototipo | Nombre legal del acreedor y tipo según contrato |
| Monto contratado | Derivado (suma de disposiciones) | Monto del contrato; puede diferir de lo dispuesto |
| Fecha de contratación y de vencimiento | Prototipo | Fechas del contrato |
| Fechas e importes de disposiciones | Prototipo | Archivo del área por disposición |
| Disposiciones registradas | Archivo fuente (solo estructura) | Importes de las disposiciones sin datos (p. ej. BBVA Cuarta a Novena) |
| Calendario de amortización | Prototipo (mensual lineal) | Tabla de amortización contractual |
| Clave RPU | Prototipo (simulada) | Clave real en el Registro Público Único |
| Historial de sobretasa | Prototipo (cambios ilustrativos en BX 537 y Santander 800) | Convenios modificatorios reales con su fecha de vigencia |

## 3. Documentos vinculados a cada crédito

Cada documento tiene un identificador `crédito:documento` (p. ej. `bbva-806:contrato`) que lo liga al financiamiento.

| Grupo | Documento | Estado en el prototipo |
|---|---|---|
| Contrato | Contrato de crédito | Pendiente de información |
| Convenios modificatorios | Un convenio por cada cambio de sobretasa del historial (`crédito:convenio-AAAA-MM-DD`) | Pendiente de información |
| Convenios modificatorios | Otros convenios (plazo, calendario, condiciones) | Pendiente de información |
| Tablas de amortización | Tabla de amortización contractual | Pendiente de información |
| Tablas de amortización | Pagos registrados por disposición | **Disponible (demostración):** abre el historial de pagos de la disposición, con origen por pago |
| Registros y autorizaciones | Constancia de inscripción RPU | Pendiente de información |
| Registros y autorizaciones | Decreto de autorización | Pendiente de información |
| Fuente de pago | Contrato de fideicomiso o mandato de pago | Pendiente de información |
| Archivos de origen | Archivo operativo del área (p. ej. `Crédito BBVA.xlsm`) | **Referencia de origen:** se consulta en la carpeta del área; no está incluido en el prototipo |

El historial de sobretasa indica en cada versión su documento de respaldo (contrato para la primera, convenio modificatorio para las siguientes), también como "Pendiente de información".

## 4. Cómo completar

1. Conseguir de SAFIN, por crédito: contrato, convenios, tabla de amortización, constancia RPU, decreto e instrucción de pago o fideicomiso.
2. Acordar con SAFIN quién puede ver la cuenta bancaria.
3. En la iteración D, cargar los documentos a un almacén y reemplazar los "Pendiente de información" por el dato extraído, con vínculo al documento y página de origen.
