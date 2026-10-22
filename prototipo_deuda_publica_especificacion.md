# Prototipo funcional — Aplicativo Web de Deuda Pública

## 1. Propósito del prototipo

El objetivo del prototipo es validar con los usuarios una hipótesis de producto:

> **Si consolidamos la información que Deuda Pública ya genera en sus procesos actuales dentro de una aplicación web histórica, trazable y consultable, el área podrá responder preguntas, analizar la deuda y generar información institucional con menor dependencia de manipulación manual de archivos, sin necesidad de modificar SIACAM ni sustituir sus herramientas operativas.**

El prototipo no busca reemplazar los Excel operativos ni intervenir SIACAM. Su propósito es tomar la información que el área ya genera y disponibilizarla de una forma más ágil, confiable y fácil de consultar.

---

## 2. Concepto general del aplicativo

> **Aplicación web interna para consolidar, consultar, analizar y generar información de Deuda Pública a partir de los archivos que el área ya utiliza actualmente.**

### Rol dentro del ecosistema

```text
Excel operativos actuales
        ↓
Carga / incorporación de información
        ↓
Aplicativo de Deuda Pública
        ↓
Consulta · Histórico · Análisis · Validación · Reportes
```

SIACAM continúa funcionando de manera independiente.

La aplicación:

- no calcula cómo debe pagarse una deuda;
- no genera instancias presupuestales;
- no modifica información en SIACAM;
- no sustituye los Excel operativos;
- no modifica los procesos financieros actuales.

Su responsabilidad comienza cuando:

> **“Ya tengo información generada. Ahora necesito utilizarla.”**

---

## 3. Usuarios principales

Para el prototipo se consideran dos comportamientos principales, sin necesidad de construir todavía un sistema complejo de roles.

### 3.1 Usuario operativo

Persona que trabaja directamente con los archivos y necesita:

- incorporar información;
- revisar que haya sido interpretada correctamente;
- buscar créditos;
- consultar disposiciones;
- revisar pagos;
- identificar inconsistencias;
- preparar información para consulta.

### 3.2 Usuario de consulta / responsable

Persona que necesita responder preguntas como:

- ¿cuál es el saldo actual?
- ¿cuánto se ha pagado?
- ¿cuánto se ha pagado de intereses?
- ¿qué deuda tenemos con determinado banco?
- ¿cuál era el saldo a determinado corte?
- ¿cómo ha evolucionado la deuda?
- ¿qué información necesito para un reporte?
- ¿qué pasó con determinado crédito?

En una primera validación ambos perfiles pueden utilizar la misma aplicación. Posteriormente se podrá determinar si realmente necesitan permisos o experiencias distintas.

---

## 4. Acciones principales del producto

La experiencia debe girar alrededor de cinco acciones:

### Incorporar
Ingresar información generada por los archivos actuales.

### Consultar
Encontrar rápidamente un crédito, banco, pago, disposición o periodo.

### Analizar
Entender saldos, amortizaciones, intereses y evolución.

### Rastrear
Entender de dónde salió un dato.

### Generar
Preparar información para reportes o solicitudes específicas.

### Navegación principal sugerida

- Inicio
- Deuda
- Pagos
- Histórico
- Reportes
- Cargas

---

# 5. Pantallas principales

## 5.1 Inicio / Dashboard

### Objetivo

Responder rápidamente:

> **¿Cuál es el estado actual de la deuda y desde qué corte estoy viendo la información?**

### Contenido

#### Corte de información

Ejemplo:

**Información actualizada al: 31 agosto 2026**

Selector:

`Agosto 2026 ▾`

#### Indicadores principales

- Saldo total de deuda
- Capital pagado en el ejercicio
- Intereses pagados en el ejercicio
- Créditos activos

#### Composición de la deuda

- Banca comercial
- Banca de desarrollo / bonos cupón cero

Posible desglose por acreedor:

- BBVA
- Banamex
- Santander
- Banobras

#### Evolución del saldo

Gráfica temporal del saldo de deuda.

#### Accesos rápidos

- Consultar deuda
- Consultar pagos
- Generar reporte

### Pregunta de validación

> “Si entraras hoy por primera vez, ¿esta información es la que esperarías encontrar?”

---

## 5.2 Explorador de Deuda

### Objetivo

Convertirse en la pantalla principal de consulta del inventario de financiamientos.

### Tabla principal

| Crédito | Banco | Tipo | Monto contratado | Saldo actual | Tasa | Vencimiento |
|---|---|---|---:|---:|---|---|
| BBVA 806 | BBVA | Banca comercial | $806 M | $... | TIIE + .45 | ... |
| BX 537 | Banamex | Banca comercial | ... | ... | ... | ... |
| Santander 800 | Santander | Banca comercial | ... | ... | ... | ... |

### Búsqueda

`Buscar crédito, banco, SRPU...`

### Filtros

- Periodo
- Banco
- Tipo de deuda
- Estatus

El objetivo es que el usuario pueda encontrar información sin conocer en qué archivo físico vive.

---

## 5.3 Detalle de Crédito

### Objetivo

Convertirse en la ficha de consulta integral de un financiamiento.

Ejemplo:

# BBVA — Crédito 806

### Información contractual

- Acreedor
- SRPU
- Monto contratado
- Fecha de contratación
- Fecha de vencimiento
- Tasa de referencia
- Sobretasa
- Tipo de financiamiento

### Saldo actual

`$XXX,XXX,XXX`

Corte:

`31 agosto 2026`

### Evolución

Gráfica de:

**Saldo insoluto por mes**

### Disposiciones

| Disposición | Monto | Saldo | Último pago |
|---|---:|---:|---|
| Primera | ... | ... | ... |
| Segunda | ... | ... | ... |
| Tercera | ... | ... | ... |

---

## 5.4 Detalle de Disposición

### Objetivo

Consultar el comportamiento histórico de una disposición específica.

### Datos principales

- Crédito
- Disposición
- Monto dispuesto
- Saldo inicial
- Saldo actual

### Historial de pagos

| Fecha | Capital | Intereses | Saldo posterior |
|---|---:|---:|---:|
| 25/01/26 | ... | ... | ... |
| 25/02/26 | ... | ... | ... |
| 25/03/26 | ... | ... | ... |

Al seleccionar un pago se abre su detalle.

---

## 5.5 Detalle de Pago

### Objetivo

Introducir trazabilidad y confianza sobre la información mostrada.

Ejemplo:

# Pago — 25 junio 2026

- Capital
- Interés
- Saldo posterior
- TIIE aplicada
- Sobretasa
- Tasa integrada

### Fuente de información

- Archivo: `Crédito BBVA.xlsm`
- Hoja: `Primera`
- Corte importado: `30 junio 2026`

### Acción

**Ver origen**

El objetivo no es reproducir Excel dentro de la aplicación, sino demostrar claramente:

> **de dónde proviene el dato mostrado.**

---

## 5.6 Consulta Histórica

### Objetivo

Responder preguntas sobre el estado de la deuda en una fecha pasada.

Selector:

### Fecha de corte

`31 marzo 2025`

### Resultado

- Saldo total
- Capital acumulado
- Intereses acumulados

Desglose por:

- Banco
- Crédito
- Tipo de deuda

Conceptualmente funciona como una:

> **“máquina del tiempo de la deuda”.**

La información histórica se consulta, no se modifica.

---

## 5.7 Consulta / Análisis Personalizado

### Objetivo

Permitir responder preguntas extraordinarias sin reconstruir manualmente la información en Excel.

Ejemplo:

### Quiero consultar

`Pagos ▾`

### Mostrar

`Capital + intereses ▾`

### Periodo

`2022 — 2026`

### Agrupar por

`Banco ▾`

### Acción

**Consultar**

### Resultado

- Tabla
- Gráfico
- Totales

Preguntas que debería ayudar a responder:

- ¿Cuánto se ha pagado durante la administración?
- ¿Cuál crédito tiene el mayor saldo?
- ¿Cuál era el saldo al primer trimestre?
- ¿Cuánto se ha pagado de intereses?
- ¿Cuánto se ha pagado por banco?
- ¿Cómo ha evolucionado determinado crédito?

---

## 5.8 Reportes

### Objetivo

Reutilizar la información consolidada para preparar reportes institucionales.

### Ejemplos de reportes disponibles

- Disciplina Financiera — Formato 02
- Registro de deuda — Formato 01
- Transparencia
- CACECAM
- Saldo de deuda pública
- Otros formatos oficiales

Para el prototipo no es necesario construir todos.

Se recomienda validar con dos:

1. Un reporte prioritario y representativo.
2. Un reporte relativamente sencillo.

### Ejemplo de flujo

**Formato 02 — Disciplina Financiera**

Campos:

- Periodo: `Segundo trimestre 2026`
- Fecha de corte: `30 junio 2026`
- Firmantes: `[predeterminados]`

Botón:

**Generar vista previa**

El objetivo de la validación es comprobar:

> **¿La información consolidada es suficiente para construir este reporte?**

No es indispensable exportar realmente a Excel o PDF en esta primera versión.

---

## 5.9 Carga de Información

### Objetivo

Alimentar la aplicación sin depender de una integración con SIACAM.

### Nueva carga

**Periodo**

`Agosto 2026`

### Archivos

Ejemplo:

- `Crédito BBVA.xlsm`
- `Crédito BX.xlsm`
- `Crédito Santander.xlsm`
- `Pagos Banobras.xlsx`

Acción:

**Procesar archivos**

### Resultado de carga

Ejemplo:

- ✅ 5 créditos identificados
- ✅ 37 disposiciones
- ✅ 42 pagos incorporados
- ⚠️ 2 registros requieren revisión

### Revisión de diferencias

| Campo | Actual | Nuevo |
|---|---:|---:|
| Saldo | 120,000 | 118,000 |

Acciones:

- Aceptar
- Revisar

### Importante para el prototipo

No es necesario construir todavía un parser real de Excel.

La carga puede simularse con datos precargados.

Lo que se valida es:

- el modelo mental;
- el flujo;
- la comprensión;
- la utilidad.

---

# 6. Regla fundamental: cada carga genera una fotografía

Cada incorporación periódica debe crear un corte histórico independiente.

Ejemplo:

- Junio 2026
- Julio 2026
- Agosto 2026
- Septiembre 2026

Cuando se carga agosto:

> **Agosto no modifica julio.**

Esto permite conservar una fotografía histórica inamovible y consultar cómo estaba la deuda en distintos momentos.

---

# 7. Qué no debe incluir el prototipo

El prototipo no debe diseñar ni simular:

- captura de instancias presupuestales;
- pantallas de SIACAM;
- generación de contrarrecibos;
- autorización de pagos;
- cálculo nuevo de TIIE;
- cálculo nuevo de intereses;
- edición de tablas de amortización;
- administración presupuestal;
- contabilidad;
- workflows complejos de aprobación.

Incluir estas funciones desviaría la validación hacia otro producto y ampliaría innecesariamente el alcance.

---

# 8. Alcance sugerido del prototipo funcional

El prototipo debería concentrarse en estas vistas:

1. Inicio
2. Explorador de deuda
3. Detalle de crédito
4. Detalle de disposición / pago
5. Consulta histórica
6. Consulta personalizada
7. Reportes
8. Carga de periodo

Las vistas pueden compartir componentes y estructuras.

---

# 9. Flujo sugerido para prueba con usuarios

El prototipo debe probarse mediante tareas y no únicamente mediante una demostración.

## Tarea 1 — Saldo total

> **Necesitas conocer el saldo total de la deuda al cierre de junio de 2026. ¿Cómo lo buscarías?**

## Tarea 2 — Crédito específico

> **Ahora necesitas saber cuánto corresponde únicamente al crédito BBVA 806.**

## Tarea 3 — Intereses

> **Necesitas saber cuánto se ha pagado de intereses de ese crédito durante 2026.**

## Tarea 4 — Consulta extraordinaria

> **Te piden saber cuánto se ha pagado de deuda durante la administración. ¿Cómo intentarías responderlo?**

## Tarea 5 — Reporte

> **Necesitas preparar el Formato 02 para el segundo trimestre. ¿Qué harías?**

## Tarea 6 — Actualización

Para el usuario operativo:

> **Terminaste el cierre de agosto y necesitas incorporar la información nueva a la plataforma. ¿Cómo esperarías hacerlo?**

---

# 10. Qué se debe validar

## Utilidad

¿La aplicación resuelve consultas que hoy son difíciles o tardadas?

## Comprensión

¿La estructura:

`Crédito → Disposición → Pago`

coincide con el modelo mental de los usuarios?

## Confianza

¿El usuario confía en los datos si puede conocer su fuente?

## Información

¿Falta algún dato indispensable?

## Consulta

¿Los filtros corresponden a la manera real en que el usuario busca información?

## Histórico

¿El concepto de corte representa correctamente cómo entiende el área la deuda?

## Reportes

¿Tiene sentido generar los formatos desde esta misma información consolidada?

## Alimentación

¿Es viable incorporar periódicamente los archivos que hoy ya utilizan?

---

# 11. Pregunta de cierre de la prueba

> **Si mañana esta herramienta funcionara realmente con sus datos, ¿qué seguirían necesitando abrir en Excel para poder responder sus consultas habituales?**

Esta pregunta permite identificar qué información necesita salir de Excel sin asumir que Excel debe desaparecer.

---

# 12. Hipótesis de producto a validar

> **Si consolidamos la información que Deuda Pública ya genera en sus procesos actuales dentro de una aplicación web histórica, trazable y consultable, el área podrá responder preguntas, analizar la deuda y generar información institucional con menor dependencia de manipulación manual de archivos, sin necesidad de modificar SIACAM ni sustituir sus herramientas operativas.**

Si esta hipótesis se valida, el siguiente paso será convertir el prototipo conceptual en una definición formal de MVP.
