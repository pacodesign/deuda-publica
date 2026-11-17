# Modo de pruebas de usabilidad (Typeform + prototipo)

**Rama:** `feat/modo-pruebas` (desde `feat/operacion-mensual-it07`) · **Fecha:** 2026-11-17 · **Responsable:** Paco Reyes
**Alcance:** escenarios reproducibles para las sesiones con la Dirección de Deuda Pública y Control de Obligaciones (SAFIN Campeche). No se modifican fórmulas, reglas financieras, resultados documentales, el motor ni el diseño general. Las tareas se hacen sobre las pantallas existentes.

---

## 1. Diagnóstico: reutilización y brechas

| Necesidad | Qué se reutiliza tal cual | Brecha | Cómo se resolvió |
|---|---|---|---|
| Rutas de las tareas | HashRouter; rutas de operación mensual (`?mes=&disposicion=`), reportes (`?naturaleza=&sujeto=&mes=`) y DEMO (`?disposicion=&mes=`) | No hay ruta de entrada a una prueba | `/#/pruebas/:tareaId`, fuera del armazón de la app y cargada de forma diferida |
| Estado inicial documental (DP-05, DP-06) | `CASOS_DOCUMENTALES`, `contextoDocumental`, `calcularIntereses`, `construirSnapshot`, `repositorioLocal().guardarVersion` (el mismo camino de la fixture E de `reportes.spec.ts`) | Ninguna | La preparación llama a esas funciones. No escribe JSON a mano |
| Estado inicial DEMO (DP-08, DP-09) | `cargarEscenario('001')`, `registrarSolicitud`, `evaluarPeriodo`, `calcularPeriodo`, `entradaSnapshot`, `historialDeSimulacion().guardarVersion`, `eventoAplicacion`, `guardarBorrador` y `confirmarVersion` | Faltaba un escenario con excepciones y revisiones desactualizadas | DP-09 opera feb–abr con las solicitudes del escenario E2E y luego registra el contrato v2 (sobretasa 0.90 desde el 26/03/2026) |
| Aislamiento | Claves `deuda-proto:*` centralizadas en constantes | Todas las tareas compartirían el mismo localStorage, y reiniciar borraría historiales reales | **Espacios por participante y tarea**: las constantes de clave pasan por `claveAlmacen()` |
| localStorage, sessionStorage y pestañas | sessionStorage ya es por pestaña; los temporales DEMO usan una señal por pestaña | Los repositorios son singletons que fijan su clave al cargar | El espacio se decide al cargar la página, a partir de sessionStorage. Entrar o salir de una tarea recarga la página una vez |
| Eventos semánticos | Todas las escrituras pasan por los repositorios (`guardarVersion`, `registrarObservacion`, `confirmarVersion`, `registrarSolicitud`, `registrarEvento`) | No existe telemetría y el cálculo no se persiste | Una notificación de una línea en cada punto de escritura, más los eventos «cálculo ejecutado», «contexto resuelto» y «reporte construido» |
| Cumplimiento | Estado verificable en los repositorios | Nada distinguía el cumplimiento de una simple visita | Criterios por tarea sobre el estado del dominio y sobre eventos emitidos por la lógica |
| Producción | — | No había un mecanismo de *feature flags* | `MODO_PRUEBAS` = `import.meta.env.DEV` o `VITE_MODO_PRUEBAS=1`. En el build normal, Vite elimina las rutas y la barra |

Lo que queda fuera de la verificación automática: la comprensión, la interpretación y la ayuda recibida. Esas se miden con Typeform y con el observador.

## 2. Arquitectura

```
Typeform ──enlace──▶ /#/pruebas/DP-0X?pid=P01&retorno=cuestionario
                         │ 1. valida tarea, pid y destino autorizado
                         │ 2. fija el espacio {sesion, tarea, corrida} en sessionStorage y recarga una vez
                         │ 3. prepara el escenario (idempotente) y valida el estado inicial
                         │ 4. «Comenzar la tarea» → pantalla de inicio de la tarea
                         ▼
   Pantallas existentes del prototipo   ◀── barra discreta (Reiniciar · Terminar y volver)
                         │ claves de almacenamiento = deuda-proto:pruebas:esp:<pid>:<tarea>|<clave original>
                         │ notificarPrueba(...) desde los repositorios y las pantallas → bitácora local
                         ▼
   «Terminar y volver» → resultado + bitácora → https://form.typeform.com/to/…#pid=…&tarea=…&resultado=…&duracion_s=…
```

| Módulo | Responsabilidad |
|---|---|
| `src/pruebas/habilitado.ts` | Control explícito `MODO_PRUEBAS` |
| `src/pruebas/espacio.ts` | Espacio aislado (`claveAlmacen`, `vaciarEspacio`), `notificarPrueba` y `enSilencio`. Sin dependencias de la app |
| `src/pruebas/bitacora.ts` | Bitácora local (`deuda-proto:pruebas:bitacora:v1`): corridas y eventos; exportación JSON y CSV |
| `src/pruebas/tareas.ts` | Registro declarativo de tareas: universo, versión, inicio, preparar, validar y verificar |
| `src/pruebas/sesion.ts` | Participante pseudónimo, corrida, preparación idempotente, inicio, cumplimiento, reinicio, cierre y errores técnicos |
| `src/pruebas/destinos.ts` | Lista de destinos de retorno autorizados (solo `https://*.typeform.com`) |
| `src/pruebas/PaginaPruebas.tsx` | Preparación, cierre y panel del facilitador (`/#/pruebas`) |
| `src/pruebas/BarraEvaluacion.tsx` | Barra inferior derecha con «Reiniciar» y «Terminar y volver al cuestionario» |

Cambios mínimos fuera de `src/pruebas/`:
- Las constantes de clave pasan por `claveAlmacen()`: historial técnico, simulación, historial de simulación, temporales, borradores, asistente, contexto de operación, explorador y firmantes.
- Se agregaron notificaciones en `repositorio.ts`, `almacen.ts`, `CalculoComparacion.tsx`, `OperacionDemo.tsx`, `OperacionMensual.tsx`, `ReporteOperacionMensual.tsx` y `ReporteDemo.tsx`.
- Se registraron la ruta y la barra en `App.tsx`, y el seguimiento de errores en `main.tsx`.
- Ninguno de estos cambios altera resultados: fuera de una pestaña en evaluación, `claveAlmacen` devuelve la misma clave y `notificarPrueba` no hace nada.

### Reglas de diseño que se cumplen
- **La preparación no ejecuta la acción evaluada.** Una prueba unitaria verifica que ninguna tarea queda cumplida solo con prepararla.
- **El éxito no depende de visitar una pantalla.** Los criterios leen el estado del dominio (versiones, observaciones, solicitudes, aplicaciones, contratos) o eventos que emite la lógica: contexto completo resuelto, cálculo con resultado y comparación, reporte construido con su cobertura.
- **Un universo por tarea:** documental o DEMO, sin mezclarlos (cubierto por prueba unitaria).
- **No se sobrescriben historiales.** El historial real del navegador nunca se lee ni se escribe durante una tarea. Reiniciar vacía solo el prefijo de esa tarea.
- **Las previsualizaciones no se convierten en aprobaciones ni en pagos:** se usan los mismos flujos y rótulos de siempre.
- **Datos personales mínimos.** Se guarda un código pseudónimo (P01, P02…) que se valida y rechaza nombres o correos. No se guardan importes capturados, observaciones, motivos ni textos libres, solo que ocurrieron. Nada se envía a ningún servidor; Typeform recibe únicamente pid, tarea, resultado y duración.

## 3. Matriz de URLs y estados iniciales

Base de pruebas: `https://<sitio de pruebas>/#/pruebas/<TAREA>?pid=<código>&retorno=<clave>`

| Tarea | Universo | Pantalla de inicio | Estado inicial preparado | Criterios de cumplimiento automático |
|---|---|---|---|---|
| DP-02 | Documental | Inicio (`/`) | Historial vacío; sin contexto recordado | La operación mensual resolvió Banamex 120 · 2026-06 · `bx-120-hoja-primera` |
| DP-03 | Documental | Operación de Banamex 120 · jun 2026 · Primera | Sin cálculo y sin versiones | Cálculo de la Primera con resultado; comparación disponible con diferencia |
| DP-04 | Documental | Ídem | Sin versiones ni observaciones | ≥1 versión técnica de la Primera; observación sobre una versión |
| DP-05 | Documental | Ídem | Primera con v1 (importes del archivo); Segunda sin versiones | Existe una v2 o posterior con motivo y versión anterior; v1 conservada |
| DP-06 | Documental | Catálogo de reportes | Primera y Segunda con v1 | Reporte documental de Banamex 120 · 2026-06 construido con 2 disposiciones y cobertura «2 de 2» |
| DP-07 | DEMO | Asistente `/deuda/demo/nuevo` | Sin créditos DEMO | Crédito creado **por el asistente** (temporal) con contrato v1 confirmado |
| DP-08 | DEMO | Operación DEMO-CRED-001 · D1 · 2026-02 | Escenario 001: contrato v1 y TIIE simuladas; febrero sin solicitud, cálculo, versión ni aplicación | Solicitud de febrero; cálculo con comparación; versión técnica; amortización aplicada |
| DP-09 | DEMO | Consolidado DEMO-CRED-001 | Feb–abr operados y aplicados (mar +0.44, abr −0.33 frente al banco); contrato v2 que deja abril desactualizado | Consolidado construido con excepciones y revisiones desactualizadas en el rango |

Notas por tarea:
- **DP-05:** para crear la v2 la persona cambia un insumo, por ejemplo «Intereses del banco para esta revisión (opcional)». El valor del ejercicio lo da la consigna. Es una captura local de prueba, no un dato del banco; las pruebas automáticas usan 482,095.74.
- **DP-02, DP-06 y DP-09** son tareas de localización o lectura. La automatización confirma que la aplicación llegó al estado exacto. La interpretación se evalúa en Typeform.

## 4. Pruebas automatizadas

| Requisito | Prueba |
|---|---|
| 1. Cada enlace funciona desde un navegador limpio, también tras recargar | E2E `PU-01` (8 tareas, un contexto nuevo por tarea) |
| 2. Datos iniciales reproducibles | E2E `PU-02` (DP-09 en dos navegadores limpios: estado idéntico salvo marcas de tiempo) y unitaria «la preparación es reproducible» |
| 3. Recorrido funcional esperado | E2E `PU-03` a `PU-08` (DP-02 a DP-09, por la interfaz) |
| 4. Estado final verificable | Los mismos E2E esperan `cumplimiento = cumplida` en la bitácora y en el retorno |
| 5. Una tarea no contamina otra | E2E `PU-09` y unitaria «cada tarea usa un solo universo» |
| 6. El reinicio no borra información ajena | E2E `PU-10` (historial real y espacio de otra tarea intactos) y unitaria `vaciarEspacio` |
| 7. Retorno a Typeform aunque no se complete | E2E `PU-11` (`resultado=no-cumplida`; la pestaña sale del modo de evaluación) |
| 8. Bitácora exportable | E2E `PU-12` (JSON y CSV descargados y validados) y unitarias de CSV y de bitácora ilegible |
| 9. Sin regresiones | Suites completas de Vitest y Playwright; `tsc` limpio; build de producción sin rutas ni pantallas de prueba |

Además, una prueba unitaria por tarea verifica que se prepara, que valida su estado inicial y que **no** queda cumplida por la preparación.

## 5. Configuración de Typeform

1. **Sitio de pruebas.** Se publica en un alias propio, no en la URL principal:
   ```bash
   VITE_MODO_PRUEBAS=1 VITE_PRUEBAS_RETORNOS='{"cuestionario":"https://form.typeform.com/to/<ID>"}' npm run build
   netlify deploy --dir dist --alias pruebas
   ```
   El resultado es `https://pruebas--deuda-publica-prototipo.netlify.app`. El sitio principal sigue sin modo de pruebas.
2. **Campos ocultos (hidden fields).** En Typeform, en *Logic → Hidden fields*, declarar `pid`, `tarea`, `resultado` y `duracion_s`. Si el cuestionario recibe `pid` desde su propio enlace (`…/to/<ID>#pid=P01`), se puede reenviar a cada tarea.
3. **Enlaces por tarea.** En cada pantalla de tarea, agregar un botón o enlace a `https://pruebas--deuda-publica-prototipo.netlify.app/#/pruebas/DP-03?pid={{hidden:pid}}&retorno=cuestionario`. Se recomienda abrirlo en una pestaña nueva. El panel `/#/pruebas` genera estos enlaces para un código dado.
4. **Retorno.** «Terminar y volver al cuestionario» abre el destino autorizado con `#pid=…&tarea=…&resultado=…&duracion_s=…`.
   - Si se prefiere volver a la pestaña original del cuestionario, basta con no configurar el destino. La app mostrará «Regresa a la pestaña del cuestionario» y la bitácora se conserva igual.
   - Solo se aceptan claves de la lista (`src/pruebas/destinos.ts` o `VITE_PRUEBAS_RETORNOS`) con URL `https://*.typeform.com`. No hay redirección abierta.

## 6. Guía para el facilitador

**Antes de la sesión**
- Usar un navegador o perfil dedicado (por ejemplo, una ventana de Chrome con perfil «Pruebas»). La bitácora vive en ese navegador.
- Abrir `/#/pruebas`. Revisar que «Resultados» esté vacío o exportar y borrar lo anterior.
- Asignar un código a cada participante (Geovanni → P01, Julia → P02) y llevar esa tabla **fuera** del prototipo.

**Durante la sesión**
- Cada enlace prepara su escenario automáticamente. No hay pasos manuales.
- Si una tarea se desordena, «Reiniciar» la devuelve a su estado inicial. El reinicio queda registrado, el tiempo sigue corriendo y no afecta otras tareas.
- Recargar la página no pierde el escenario. Si se abre de nuevo el mismo enlace, la tarea se retoma («Continuar la tarea»).
- Repetir una tarea ya terminada crea un intento nuevo, con un escenario limpio.

**Después de la sesión**
- En `/#/pruebas`, usar «Exportar JSON» (detalle de eventos) y «Exportar CSV» (una fila por corrida: duración, cumplimiento, segundos hasta cumplir, reinicios, errores, cierre y secuencia de eventos).
- «Borrar escenarios de prueba» elimina solo las claves `deuda-proto:pruebas:esp:*`. «Borrar bitácora» elimina las corridas; conviene exportar antes.
- Si una pestaña quedó en modo de evaluación, el panel ofrece «Salir del modo de evaluación en esta pestaña».

**Recuperación**
- Si el escenario no queda listo, la pantalla de preparación lo dice («Avisa al facilitador») con el problema detectado y no deja comenzar.
- Errores técnicos no controlados durante una tarea quedan en la bitácora (`error-tecnico`, mensaje truncado).
- Si la bitácora se daña, se respalda como `deuda-proto:pruebas:bitacora:v1:ilegible:<fecha>` y se empieza una nueva.

## 7. Limitaciones conocidas
- La bitácora es local a cada navegador. Para consolidar varias computadoras, exportar en cada una.
- En el build de producción permanece el módulo inerte de bitácora (sin rutas, pantallas ni activación posible). La activación requiere `MODO_PRUEBAS`.
- La duración incluye el tiempo de reinicios y las pausas de la sesión. La observación cualitativa la registra el observador.
