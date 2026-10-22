# Entrega C01 · Captura municipal (flujo conceptual)

| Campo | Valor |
|---|---|
| Iteración | C — Captura y seguimiento municipal (conceptual) |
| Prompt | `docs/paquete_estrategia/prompt_C01_captura_municipal.md` |
| Fecha | 22 de octubre de 2026 |
| Rama | `feat/deuda-iteracion-C` (creada desde `feat/deuda-iteracion-B`; sin PR a `main`) |
| Commits | `75cc996` … `a4bfb9a` |
| Estado | **Implementado en rama** — QA técnico automatizado OK. Falta revisión interna y validación con SAFIN. |

> **Flujo conceptual · hipótesis por validar con SAFIN.** No es un proceso aprobado. No hay correo ni servidor: lo capturado se guarda solo en el navegador.

---

## 1. Problema que atiende

La estrategia plantea, como hipótesis, que SAFIN reciba cada mes la información de deuda de los municipios mediante un formulario. Hoy el Formato 02 (A04) muestra el apartado municipal como "pendiente de carga". C01 prototipa la captura para validar el flujo, los campos y los roles antes de decidir nada.

## 2. Situación antes del cambio

- No había nada municipal en el prototipo, salvo el apartado "pendiente" del Formato 02.
- La estrategia exige no inventar municipios, llamar "Enlace municipal" al responsable y tratar periodicidad, campos, rol y obligatoriedad como hipótesis.
- El handover de Víctor no define este flujo.

## 3. Qué se añadió

### Pantalla "Captura municipal" (`/municipal`)
- Franja fija: flujo conceptual, hipótesis, sin correo ni servidor.
- **Selector de rol simulado:** Coordinador SAFIN | Enlace municipal. No hay autenticación hasta la iteración D.

### Coordinador SAFIN
- **Abrir periodo:** elige uno de los 12 meses anteriores al actual (periodicidad mensual marcada como hipótesis).
- **Lista de los 13 municipios** del periodo con su estado (sin iniciar, borrador, enviado simulado), última actualización y conteo por estado. El catálogo se marca "a confirmar con SAFIN" y no trae cifras precargadas.
- **Preparar invitación:** muestra el texto dirigido al "Enlace municipal de [municipio]" y un acceso de ejemplo, con la advertencia **"No se envía: el prototipo no tiene correo"**. Se puede copiar el texto.
- **Restablecer datos de demostración** (borra lo guardado en el navegador, con confirmación).

### Enlace municipal · captura en 4 pasos
1. **Municipio y periodo:** se eligen (simulando el acceso) y se confirman con una casilla.
2. **Declaración del mes:**
   - *Sin deuda:* sin obligaciones vigentes.
   - *Sin movimientos:* obligaciones vigentes sin disposiciones, amortizaciones ni cargos; se registran sus saldos.
   - *Registrar obligaciones.*
3. **Obligaciones**, una o varias: acreedor, identificador o contrato, clave RPU si existe, saldo inicial, disposiciones, amortizaciones, intereses, comisiones y otros cargos, saldo final, fecha del último movimiento y **evidencia** (solo se registra el nombre del archivo; no se sube).
   - Obligatorios mínimos: **acreedor, saldo inicial y saldo final**. El resto es opcional y se etiqueta "propuesto · por validar".
   - **Control orientativo de saldo** en cada obligación: saldo final esperado = saldo inicial + disposiciones − amortizaciones. Intereses y comisiones no cambian el saldo. Si la diferencia pasa de **$1**, pide una explicación, pero **no bloquea** el envío una vez explicada.
4. **Revisión y envío:** resumen (saldos inicial y final, flujos del mes, obligaciones con diferencia), lista de pendientes y botón **"Enviar a SAFIN (simulado)"**. Al enviar, la captura queda de solo lectura con la nota de que no se transmitió a ningún servidor.

### Borrador local
- Se guarda automáticamente en el navegador y se puede **retomar** al volver o recargar. La pantalla indica la hora del último guardado y aclara que no es un servidor.
- Si el navegador bloquea el almacenamiento, se avisa que los cambios se perderán al recargar, sin fallar.
- El acceso del Enlace usa los parámetros `rol`, `municipio` y `mes` en la dirección, separados del periodo compartido de la plataforma.

### Validaciones
- Montos no negativos; fecha dentro del mes reportado.
- "Sin deuda" no admite obligaciones; "sin movimientos" exige saldos y flujos en cero.
- Confirmación de municipio y periodo y elección de declaración.

## 4. Archivos

| Archivo | Cambio |
|---|---|
| `src/data/municipal/index.ts` (+ prueba) | **Nuevo.** Catálogo, tipos, conciliación, validaciones, resumen, invitación y guardado local seguro. |
| `src/pages/municipal/CapturaMunicipal.tsx` | **Nuevo.** Pantalla con rol simulado. |
| `src/pages/municipal/VistaCoordinador.tsx` | **Nuevo.** Periodos, estado por municipio e invitación. |
| `src/pages/municipal/VistaEnlace.tsx` | **Nuevo.** Captura en 4 pasos. |
| `src/pages/municipal/FormularioObligacion.tsx` | **Nuevo.** Obligación con control de saldo y evidencia. |
| `src/pages/municipal/useEstadoMunicipal.ts` | **Nuevo.** Estado con borrador en el navegador. |
| `src/App.tsx`, `Sidebar.tsx`, `routeTitles.ts` | Ruta y menú. |

## 5. Pruebas y verificación

| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 110 de 110 pasan |
| `npm run build` | OK |
| Prueba de extremo a extremo en navegador | Abrir septiembre 2026; invitación para Hopelchén (no se envía); entrar por el acceso de ejemplo; fecha fuera del mes y diferencia de $50,000 sin explicar bloquean el envío; recargar y retomar el borrador; explicar, agregar una segunda obligación y enviar; Carmen "sin deuda"; SAFIN ve 2 enviados y 11 sin iniciar; sin errores en consola |

**Casos cubiertos por pruebas:**
- Catálogo de 13 municipios sin duplicados.
- Conciliación: cuadra; intereses no cambian el saldo; tolerancia de $1; sin saldos no concilia.
- Obligatorios mínimos y opcionales; montos negativos; fecha fuera del periodo.
- Diferencia sin explicar es error; explicada ya no impide enviar.
- Declaraciones excluyentes ("sin deuda", "sin movimientos", "registrar obligaciones").
- Resumen de varias obligaciones.
- Invitación dirigida al Enlace municipal, sin afirmar un envío.
- Guardado local: guarda y retoma; navegador que bloquea el almacenamiento; datos corruptos.

## 6. Cómo verlo en local

```bash
npm install
npm run dev
```

Abre http://localhost:5173/#/municipal

### Demo en 5 pasos
1. Como **Coordinador SAFIN**, abre **septiembre de 2026**.
2. En **Hopelchén**, pulsa **Preparar invitación**: el texto aparece con la advertencia "No se envía". Copia el acceso y ábrelo.
3. Como **Enlace municipal**, confirma, elige **Registrar obligaciones** y captura una con saldo final que no cuadre: aparece el control y pide explicación.
4. Recarga la página: el borrador sigue ahí. Explica la diferencia, revisa y **envía (simulado)**.
5. Vuelve a **Coordinador SAFIN**: Hopelchén aparece como enviado.

## 7. Pendientes de validación con SAFIN

1. ¿La periodicidad debe ser mensual? ¿Es obligatoria para todos los municipios?
2. ¿Quién es el Enlace municipal en cada ayuntamiento (Tesorería u otra área)?
3. Campos definitivos y cuáles son obligatorios; ¿se pide clave RPU?
4. ¿Qué evidencia se acepta (estado de cuenta, oficio, tabla de amortización)?
5. Tolerancia del control de saldo y tratamiento de diferencias.
6. Confirmar el catálogo de municipios.

## 8. Fuera de alcance de C01

- Revisión, observaciones, devolución y congelamiento por SAFIN; vista trimestral; PDF/Excel municipal (**C02**).
- Autenticación, almacenamiento en servidor, correo real y carga de archivos (**D**).
