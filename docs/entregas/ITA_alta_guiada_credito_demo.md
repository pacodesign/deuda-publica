# Alta guiada de crédito DEMO (stepper en acordeón)

**Rama:** `feat/operacion-mensual-it07` · **Fecha:** 2026-11-05 · **Responsable:** Paco Reyes
**Alcance:** experiencia de alta de un crédito DEMO en `/deuda/demo/nuevo`. No cambia el motor, las reglas de validación, el almacén de la simulación, el expediente ni los resultados documentales.

## Etapas
| # | Etapa | Qué se configura | Resumen al completarla |
|---|---|---|---|
| 1 | Identificación | Identificador DEMO-…, nombre, acreedor, tipo de financiamiento, moneda, referencia, descripción | Nombre · acreedor · tipo |
| 2 | Términos del contrato | Contratación, vencimiento, monto contratado, primera disposición, número de disposiciones (periodicidad mensual) | Monto · vigencia · disposiciones |
| 3 | Condiciones financieras | Tipo de tasa, plantilla de intereses, convención de días, esquema de amortización, política de vigencia, sobretasas o tasa fija | TIIE 28 + sobretasa (o tasa fija) · esquema |
| 4 | Disposiciones y calendario | Cada disposición y su calendario DEMO (fecha de referencia por periodo editable) | N de N disposiciones · periodos |
| 5 | Tasas de referencia | TIIE simuladas que pide el calendario; «No aplica» con tasa fija | N de N fechas con TIIE |
| 6 | Documentos (opcional) | Referencias documentales locales | N documentos o «Sin documentos» |
| 7 | Revisión y confirmación | Resumen con «Editar» por bloque, validación completa y «Confirmar contrato DEMO v1» | Contrato DEMO v1 confirmado |

## Comportamiento
- Acordeón vertical como stepper: solo la etapa en curso está abierta; las completadas muestran ✓, su resumen y «Editar»; las siguientes quedan bloqueadas. Barra de avance y «Paso N de 7». La etapa va en la URL (`?paso=`); el foco y la vista pasan al encabezado de la etapa al avanzar.
- «Continuar» valida la etapa con las funciones existentes (`validarAlta`, `validarConfiguracion`) y no avanza si hay errores.
- Pasos 1–3 se guardan en la sesión del navegador. Al terminar el 3 se crea el crédito (`crearCredito`) y su borrador (`guardarBorrador`); desde ahí la URL lleva `?credito=` y lo editado se guarda en el borrador al cambiar de etapa. Identificación, términos y tipo de tasa quedan registrados (sin API de modificación; se muestran en solo lectura).
- Tasas: se puede continuar con fechas faltantes (el cálculo de esos meses se bloquea, como ya hacía el motor); la etapa queda «Parcial».
- Cada etapa conserva «Rellenar con datos demo» (en tasas: «Registrar TIIE demo faltantes», que sí guarda las tasas ficticias).
- Al confirmar: aviso «Contrato DEMO configurado» y accesos a operación mensual, expediente y nueva alta. El expediente de un crédito sin contrato ofrece «Continuar el alta paso a paso».
- Se eliminó la duplicidad: el tipo de tasa se elige solo en la etapa 3 y el número de disposiciones solo en la 2.

## Archivos
Nuevo: `src/pages/simulacion/NuevoCreditoDemo.module.css`, `e2e/demo-asistente.spec.ts`. Reescrito: `src/pages/simulacion/NuevoCreditoDemo.tsx`. Modificados: `ExpedienteDemo.tsx` (exporta `ListaProblemas`, `TablaSobretasas`, `TablaCalendario`; acceso a continuar el alta; etiqueta accesible de «Regenerar calendario»), ayudas y pruebas E2E del alta (`ayudas-demo.ts`, `demo-relleno`, `demo-circuito`, `demo-casos`) con el mismo recorrido por etapas.

## Pruebas (resultados reales)
- Vitest: **488 aprobadas**. TypeScript y build correctos.
- Playwright: **60 aprobadas** (2 workers), incluida la nueva prueba del asistente (validación por etapa, avance, editar etapa completada, reanudación tras recargar) y E2E-31, que reproduce los tres meses del escenario 001.

## Créditos temporales y eliminación (2026-11-05)
- **Temporales:** el crédito que se crea en el alta guiada es de práctica. Se guarda en el almacén de la simulación (para operar sus meses con el mismo motor) y se registra en `deuda-proto:demo-temporales:v1` con la sesión de su pestaña. No aparece en la tabla «Créditos DEMO» del explorador. Cada pestaña renueva su señal cada 20 s; al abrir la app se eliminan, con todo lo suyo, los temporales de otras sesiones sin señal en 90 s (pestaña cerrada). Los de otra pestaña abierta se respetan. (`src/data/simulacion/temporales.ts`)
- **Eliminar:** la tabla «Créditos DEMO» tiene «Eliminar» con confirmación. Quita el crédito, su borrador, contratos, solicitudes, aplicaciones, documentos y las versiones/eventos de su historial de simulación. El catálogo de TIIE simuladas se conserva (es compartido). El historial técnico documental u operativo no se toca. (`eliminarCredito` en `almacen.ts`, `eliminarHistorialSimulacionDe`)
- Los escenarios de referencia (botones «Cargar escenario») siguen guardándose y listándose.
- Pruebas: 4 unitarias nuevas (`temporales.test.ts`) y 1 E2E nueva (temporal operable que no se lista; eliminar un escenario). Vitest **492**, Playwright **61** aprobadas.
