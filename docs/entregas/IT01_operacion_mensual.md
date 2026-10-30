# IT01 · Navegación y circuito operativo mensual

29 de octubre de 2026 · Rama `feat/operacion-mensual-it01`, creada desde `feat/deuda-inteligencia-interpretable`.

**Estado:** implementado localmente en rama. Las pruebas automatizadas (221), el tipado y el build pasan, y el recorrido se verificó en navegador (escritorio, tablet y móvil). Pendiente: validación con Geovanni y Julia. No hay aprobación institucional registrada.

## A. Diagnóstico inicial

**Arquitectura técnica**
- React 19, TypeScript y Vite 5, con HashRouter (react-router 6).
- Design system propio M3 (`@ds`); Tailwind solo para layout.
- Los datos son locales y síncronos: `src/data` (seed → generate).
- El estado global (periodo compartido `?periodo=`) vive en `AppStateContext`.
- La memoria de navegación se guarda en `sessionStorage` (`navegacion/contexto.ts`).
- Pruebas con Vitest y render estático.

**Ubicación funcional**
- Listado: el explorador `/deuda` (banco → créditos).
- Detalle del crédito: `/deuda/:creditoId` (`pages/deuda/DetalleCredito.tsx`).
- Detalle de la disposición: `/deuda/:creditoId/:disposicionId`.

**Cómo viaja el contexto entre pantallas**
- El crédito, en el path.
- El banco, en la relación `credito.acreedor`.
- El periodo de consulta, en `?periodo=`.
- Las migas se definen de forma centralizada en `navegacion/mapa.ts`.

**Componentes reutilizados**
- `Tile`, `BentoGrid`, `Button`, `Chip` (variante filter) y `Tag` del design system.
- `Select`, `DataTable` (fila activa), `InlineNotice`, `EmptyState` y `SimulatedDataNotice`.
- `MarcaNivel` y `NIVELES`; `hrefExplorador`.
- `disposicionesConRegistro`: el cruce existente entre las hojas del archivo fuente y los datos del prototipo.

**Decisión de navegación**

Se eligió una **ruta anidada del crédito**, `/deuda/:creditoId/operacion-mensual`, por estas razones:
- El crédito sigue siendo el eje.
- Las migas quedan Banco › Crédito › Operación mensual.
- Atrás y adelante del navegador funcionan con periodo y disposición en la URL (`?mes=YYYY-MM&disposicion=<clave>`).
- No se toca el detalle existente: una pestaña habría competido con sus secciones.

## B. Implementación

**Archivos nuevos**
- `src/navegacion/operacionMensual.ts`:
  - Validación del periodo (`YYYY-MM`, mes 01–12, sin `Date` para evitar errores por zona horaria) y su etiqueta.
  - Años del selector y disposiciones operativas con clave estable.
  - Enlace a la vista.
  - Memoria del último contexto por crédito en `sessionStorage`, siguiendo el patrón de `contexto.ts`.
- `src/pages/deuda/OperacionMensual.tsx`: vista con encabezado, periodo operativo, contexto, disposiciones y aviso de continuidad.
- Pruebas: `src/navegacion/operacionMensual.test.ts` y `src/pages/deuda/operacionMensual.test.tsx`.

**Archivos modificados**
- `src/App.tsx`: ruta nueva, declarada antes de la de disposición.
- `src/navegacion/mapa.ts`:
  - Definición de la ruta: título y uso de periodo propio ("usa su propio periodo operativo, no el periodo consultado").
  - Migas.
- `src/pages/deuda/DetalleCredito.tsx`: botón "Operación mensual" en el encabezado. Regresa al último periodo y disposición usados para ese crédito.
- `src/navegacion/mapa.test.ts`: 19 rutas y nuevas migas.

**Comportamiento**
- **Periodo**
  - No se elige un mes por defecto.
  - Se aplica solo cuando se eligen mes y año.
  - Los años van de la contratación al vencimiento registrados del crédito. El repositorio no define otro rango.
  - Un periodo fuera de esa vigencia se avisa, pero no se bloquea.
  - "Quitar periodo" lo limpia.
- **Disposiciones**
  - Se listan las hojas del archivo fuente más las del prototipo.
  - Se muestran número, crédito, registro en el archivo fuente, si hay datos en el prototipo y fecha de disposición (marcada "demostración").
  - **No se muestran montos, saldos ni tasas.**
  - Los chips "Todas las disposiciones (N)" y uno por disposición fijan el alcance. Seleccionar una fila de la tabla también lo fija.
  - "Ver todas" regresa a la vista general.
- **Vigencia**: el prototipo no tiene reglas de vigencia por periodo, así que se declara que no se afirma cuáles disposiciones intervienen en el mes.
- **Parámetros inválidos**
  - Un mes imposible, o una disposición de otro crédito (por ejemplo, al cambiar de crédito), se limpia de la URL (`replace`) y se avisa.
  - Un crédito inexistente muestra un estado de error con salida al explorador.
  - Un crédito sin disposiciones muestra un estado vacío con regreso al detalle.
- **Continuidad**: un aviso informativo indica que la incorporación de insumos y el cálculo llegarán en las siguientes iteraciones. Seleccionar un periodo no lo marca como revisado, registrado ni pagado.

## C. Experiencia resultante

1. Inicio → Bancos, créditos y disposiciones → Banamex → Banamex BX 120.
2. En el detalle, **Operación mensual**.
3. La vista identifica el banco, el crédito y la SRPU; muestra "Sin periodo seleccionado" y las 3 disposiciones vinculadas.
4. El usuario elige Junio y 2026; el periodo queda en la URL (`?mes=2026-06`).
5. Elige "Única". La tabla se reduce a esa disposición y el periodo se conserva. Cambiar a Julio conserva la disposición.
6. "Ver todas" regresa al conjunto. Atrás y adelante del navegador recorren cada estado.
7. "Volver al detalle del crédito" lleva al detalle intacto. Volver a entrar recupera el último periodo y disposición.

## D. Pruebas

**Automatizadas (Vitest): 221 en total, 9 nuevas**
- Validación de periodos (incluido enero, sin corrimiento de zona horaria).
- Años del selector y vigencia.
- Disposiciones reales por crédito:
  - BBVA 806: 9, de las cuales 3 tienen datos.
  - BX 120: Primera, Segunda y Única, con la diferencia señalada.
  - FONREC sin archivo fuente.
- Claves únicas entre créditos; enlaces y memoria del contexto.
- Render de la vista:
  - Acceso desde el detalle.
  - Estado inicial sin mes.
  - Periodo y disposición seleccionados.
  - Sin importes (`$`).
  - Crédito inexistente.
- Migas y título de la ruta.

**Navegador (Playwright), escenarios 1 a 10 del prompt**
- Acceso principal; contexto correcto; periodo (elegir solo el mes no lo aplica).
- Selección de disposición y regreso; atrás y adelante.
- Cambio de crédito con una disposición incompatible: se limpia y se avisa.
- Mes `2026-13` limpiado; crédito inexistente.
- Regresión de `/`, `/deuda`, detalle de crédito, detalle de disposición, Histórico, Composición, Inteligencia y Reportes.
- Tablet (820 px) y móvil (390 px) sin desbordamiento horizontal.
- 0 errores de consola.

**Limitaciones**
- No hay pruebas con lector de pantalla real.
- En móvil, la tabla de disposiciones se desplaza horizontalmente dentro de su contenedor, como el resto de las tablas.

## E. Pendientes para la Iteración 2 (no implementados)

- Definir las fechas contractuales de inicio y fin del periodo de intereses por crédito y su relación con el mes operativo.
- Confirmar con SAFIN las disposiciones reales de Banamex BX 120 (archivo: Primera y Segunda; prototipo: Única) y de los demás créditos con diferencias.
- Reglas de vigencia de disposiciones por periodo, si existen en los contratos.
- Catálogo de insumos mensuales a precargar o capturar (TIIE, importes bancarios) y su fuente.
- Rango de meses disponible para operar, si debe ser distinto de contratación → vencimiento.

## F. Restricciones

- Se preservó la arquitectura: no se reemplazaron rutas, dependencias ni el detalle del crédito.
- No hay fórmulas financieras nuevas ni cambios a cálculos existentes.
- No hay importes, registros de pago, persistencia de cortes ni integraciones simuladas.
- Los datos de demostración siguen etiquetados como tales.
- No se tocaron funcionalidades de iteraciones posteriores, ni Inteligencia, Municipios o Reportes.
