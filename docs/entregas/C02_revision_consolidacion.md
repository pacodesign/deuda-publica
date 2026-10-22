# Entrega C02 · Revisión y consolidación municipal

| Campo | Valor |
|---|---|
| Iteración | C — Captura y seguimiento municipal (conceptual) |
| Prompt | `docs/paquete_estrategia/prompt_C02_revision_consolidacion.md` |
| Fecha | 22 de octubre de 2026 |
| Rama | `feat/deuda-iteracion-C` (sin PR a `main`) |
| Commits | `ca256a7` … `921e35b` |
| Estado | **Implementado en rama** — QA técnico automatizado OK. Falta revisión interna y validación con SAFIN. |

> **Flujo conceptual con captura simulada.** Sin servidor ni autenticación (iteración D). El escenario de demostración usa acreedores genéricos y montos ficticios marcados DEMO.

---

## 1. Problema que atiende

C01 permitió capturar y enviar. Falta lo que haría SAFIN con eso: revisar, observar, devolver, recibir correcciones, validar y cerrar cada mes, y luego consolidar sin contar dos veces y sabiendo quién falta. El Formato 02 (A04) tenía el apartado municipal "pendiente de carga".

## 2. Situación antes del cambio

- Capturas con 3 estados (sin iniciar, borrador, enviado) guardadas en el navegador.
- Sin revisión, historial, consolidado ni salidas municipales.

## 3. Qué se añadió

### Flujo de revisión (máquina de estados)

| Acción | Rol | Desde | Hacia |
|---|---|---|---|
| Editar | Enlace | sin iniciar, borrador, observado | borrador (u observado) |
| Enviar | Enlace | borrador | enviado (guarda v1) |
| Reenviar corrección | Enlace | observado | corregido (guarda v2…; observaciones atendidas) |
| Observar y devolver | SAFIN | enviado, corregido | observado |
| Validar | SAFIN | enviado, corregido | validado |
| Congelar | SAFIN | validado | congelado (definitivo) |

- Cualquier otra transición se rechaza con un mensaje. **Lo congelado no se modifica.**
- No se envía con pendientes ni se devuelve sin una observación escrita.
- Las capturas guardadas con C01 se completan automáticamente con los campos nuevos.

### Historial simulado
- **Versiones:** cada envío y reenvío guarda una copia completa (v1, v2…). **Comparar versiones** muestra qué cambió por obligación y campo.
- **Eventos:** fecha, rol, acción, estado anterior y nuevo, y comentario.

### Bandeja de revisión (Coordinador SAFIN)
- Pestañas **Bandeja de revisión** y **Consolidado**.
- Tabla por municipio y mes: estado, versión, días desde el envío y observaciones pendientes. Filtro por los 7 estados y conteo de cada uno.
- **Panel de revisión:** resumen, obligaciones con control de saldo y evidencia, observaciones (pendientes o atendidas), formulario para observar **por obligación y campo** o en general, botones **Observar y devolver**, **Validar** y **Congelar versión** (con confirmación), historial y versiones.
- **Cargar escenario de demostración** (3T 2026) y **Restablecer**, ambos con confirmación.

### Enlace municipal
- Aviso **"SAFIN observó el reporte y lo devolvió"** con la lista de observaciones, que también aparecen dentro de la obligación correspondiente.
- **Reenviar corrección (simulado)**.
- Avisos de en revisión, validado y congelado; solo lectura fuera de borrador u observado.

### Consolidado mensual y trimestral
- **Solo entran capturas validadas o congeladas**; cada municipio cuenta **una vez por mes** con su versión vigente (las versiones anteriores nunca suman).
- **Mensual:** saldo inicial, flujos y saldo final por municipio; los faltantes se listan con su motivo (sin iniciar, en captura, pendiente de validar).
- **Trimestral:** saldo al cierre = saldo final del último mes, **solo si ese mes está validado** (si no, "Sin dato"); flujos = suma de los meses validados; trimestres **incompletos** señalados.
- **PDF y Excel** con el documento institucional de A04, titulados **"Análisis municipal de deuda · BORRADOR"**, con fuente "captura municipal simulada" y advertencias.

### Formato 02 · apartado municipal
- Si hay capturas validadas en el navegador para el trimestre, el apartado "Deuda de los ayuntamientos" muestra un renglón por municipio (amortizaciones e intereses del trimestre, saldo al cierre), con la nota **"Captura municipal SIMULADA · solo validadas · flujos del trimestre, no acumulados al año; no se suma al consolidado"**. Lo mismo en el Excel.
- Sin capturas validadas, sigue "Pendiente de carga". El consolidado del Estado no cambia.

## 4. Escenario de demostración (3T 2026, montos DEMO)

| Municipio | Julio | Agosto | Septiembre |
|---|---|---|---|
| Campeche | Congelado | Congelado | Validado |
| Carmen | Congelado | Validado | Corregido (v2 tras observación) |
| Calkiní (sin deuda) | Validado | Validado | Enviado |
| Champotón (sin movimientos) | Validado | Validado | Validado |
| Escárcega | Validado | Observado | Sin iniciar |
| Hopelchén | — | — | Borrador |

Acreedores "Banco de prueba A/B", identificadores y evidencias con prefijo DEMO.

## 5. Archivos

| Archivo | Cambio |
|---|---|
| `src/data/municipal/flujo.ts` (+ prueba) | **Nuevo.** Transiciones por rol, versiones, eventos, observaciones y comparación de versiones. |
| `src/data/municipal/consolidado.ts` | **Nuevo.** Consolidado mensual y trimestral, faltantes y bloques para PDF/Excel. |
| `src/data/municipal/escenario.ts` | **Nuevo.** Escenario de demostración construido con el propio flujo. |
| `src/data/municipal/index.ts` | 7 estados, observaciones, versiones, eventos y normalización de capturas de C01. |
| `src/pages/municipal/PanelRevision.tsx`, `ConsolidadoMunicipal.tsx` | **Nuevos.** Revisión SAFIN y consolidado. |
| `src/pages/municipal/VistaCoordinador.tsx`, `VistaEnlace.tsx`, `FormularioObligacion.tsx`, `useEstadoMunicipal.ts`, `CapturaMunicipal.tsx` | Bandeja, corrección del Enlace, acciones a través del flujo, impresión. |
| `src/data/reportes/formato02.ts` (+ prueba), `src/utils/excel.ts`, `Formato02Vista.tsx`, `DetalleReporte.tsx` | Apartado municipal con el consolidado validado. |

## 6. Pruebas y verificación

| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 123 de 123 pasan |
| `npm run build` | OK |
| Prueba de extremo a extremo en navegador | Cargar escenario; revisar Carmen, comparar v1/v2, validar y congelar; observar Calkiní; el Enlace ve la observación y reenvía (corregido); consolidado trimestral, PDF y Excel; Formato 02 3T 2026 con apartado municipal; sin errores en consola |

**Error encontrado y corregido durante la prueba:** al pasar de una captura con la comparación v1/v2 abierta a otra con una sola versión, la pantalla quedaba en blanco. El panel ahora se reinicia por captura y la comparación se protege.

**Casos cubiertos por pruebas:**
- Flujo completo enviar → observar → corregir → validar → congelar con versiones y eventos.
- Transiciones inválidas rechazadas, incluido modificar o reenviar lo congelado.
- Roles: el Enlace no valida; SAFIN no edita.
- No se envía con pendientes; no se observa sin texto.
- Comparación de versiones.
- Capturas de C01 normalizadas.
- Consolidado mensual: solo validadas; faltantes con motivo.
- **Sin doble conteo:** una captura con 2 versiones cuenta una vez con su versión vigente.
- Trimestral: saldo del último mes validado, flujos sumados, incompletos señalados.
- Escenario con acreedores genéricos.
- Formato 02: "pendiente" sin capturas; con escenario muestra municipios sin alterar el consolidado del Estado.

## 7. Cómo verlo en local

```bash
npm install
npm run dev
```

Abre http://localhost:5173/#/municipal

### Demo en 5 pasos
1. Como **Coordinador SAFIN**, pulsa **Cargar escenario de demostración**.
2. En la bandeja de septiembre, **Revisar** Carmen → **Comparar con v1** → **Validar** → **Congelar versión**.
3. **Revisar** Calkiní, añade una observación y **Observar y devolver**.
4. Abre el acceso del Enlace de Calkiní (rol **Enlace municipal**): ve la observación y **Reenviar corrección**.
5. En **Consolidado → Trimestral 3T 2026**, descarga PDF y Excel; luego abre **Reportes → Formato 02** del 3T 2026 y revisa el apartado municipal.

## 8. Pendientes de validación con SAFIN

1. ¿Los 7 estados y quién ejecuta cada acción reflejan cómo trabajaría el área?
2. ¿Qué entra al consolidado (solo validado, o también enviado)?
3. Reglas de cierre: plazo para enviar, quién congela, ¿se puede reabrir con justificación?
4. ¿Cómo debe integrarse la deuda municipal al Formato 02 (acumulado anual, saldo al 31 dic anterior)?
5. Plazos y recordatorios para municipios faltantes.

## 9. Limitaciones declaradas

- Todo vive en el navegador de quien usa el prototipo: no se comparte entre usuarios ni equipos.
- Sin autenticación: los roles se simulan.
- Las evidencias son solo nombres de archivo.
- Correo, servidor, permisos reales y bitácora inalterable quedan para la iteración **D**.
