# AI03 · Recorridos de exploración de la deuda

**Estado:** implementado en rama `feat/deuda-exploracion` (creada desde `feat/deuda-inicio-ejecutivo`). QA técnico automatizado OK; **falta revisión interna**. No validado por SAFIN.
**Fecha:** 2026-10-27 · **Commit:** `0fc152e`

## Modelo jerárquico

```
Deuda total ── Inicio (saldo al cierre) · Composición · Explorador "Resumen por banco"
  └─ Categoría (tipo de banca) ── /deuda?tipo=…&vista=bancos
      └─ Banco ── /deuda?banco=…&vista=creditos                        icono account_balance
          └─ Crédito ── /deuda/:creditoId                               icono request_quote
              ├─ Información contractual ── ?seccion=expediente
              ├─ Tasas ── ?seccion=tasas · Costo ── ?seccion=costo · Documentos ── ?seccion=documentos
              └─ Disposiciones ── ?seccion=disposiciones
                  └─ Disposición ── /deuda/:creditoId/:disposicionId   icono account_tree
                       saldo al corte, movimientos (capital, intereses, tasa, saldo posterior), anterior/siguiente
Consulta (flujos) ── /pagos?consulta=…&mostrar=…&agrupar=…&resaltar=…&orden=…
```

No se creó ninguna vista nueva ni otra fuente de cálculo. Todo usa `composicionAcreedorConCreditos`, `composicionPorCategoria`, `saldoCreditoEnCorte`, `estatusCreditoEnCorte`, `sobretasaVigente`, `saldoDisposicionEnCorte`, `disposicionesConRegistro` y el motor `ejecutarConsulta`. Los expedientes no cambian: solo se enlazan.

## Cambios

| Requerimiento | Implementación |
|---|---|
| Navegación contextual desde agregados | Inicio: acreedor → créditos del banco; tipo de banca → bancos de ese tipo; capital e intereses → consulta ya armada por banco. Composición: chips "Ver créditos de:" bajo las gráficas por acreedor y por banca. Explorador: banco → sus créditos (en la misma página). Consulta: cada fila → banco, crédito o tipo |
| Mantener filtros al cambiar de vista | Banco, tipo, estatus, año de contratación, búsqueda, vista y orden viven en la URL del explorador. La última búsqueda se recuerda en la pestaña (`src/navegacion/contexto.ts`, sessionStorage): las migas "Bancos, créditos y disposiciones" y "<Banco>" regresan a ella. **El corte** es el periodo compartido y se conserva en todo el recorrido |
| Tablas analíticas con orden y filtros reutilizables | `src/utils/orden.ts` (orden puro, serializable en la URL) + adaptador `DataTable` con `sortValue` por columna. Se usa en el explorador (créditos y bancos) y en la consulta |
| Resumen ↔ tabla detallada sin perder contexto | Explorador con SegmentedButton "Resumen por banco ↔ Créditos". Los filtros persisten y "Todos los bancos" sube un nivel. Inicio conserva gráfica ↔ tabla en la evolución |
| Menos clics, regreso claro | Número de disposiciones en la tabla → directo a las disposiciones del crédito; "Pagos de este crédito en el periodo"; anterior/siguiente disposición; migas banco → crédito → disposición; el botón Atrás del navegador también restaura filtros y consulta |
| Distinguir banco, crédito y disposición | Icono y nombre fijos por nivel (`src/navegacion/niveles.tsx`): en el encabezado del crédito ("Banco: X" enlazado), de la disposición ("Banco", "Crédito" y título con icono) y en la tabla de disposiciones |
| Expediente contractual accesible | Chip "Información contractual" en el crédito, botón desde la disposición y enlace `?seccion=expediente` |
| Reutilizar motores de consulta | La consulta acepta parámetros y ejecuta `ejecutarConsulta` sin cambios |

## Cuidados explícitos

- **Año de contratación ≠ periodo de consulta.** El filtro del explorador se llama "Año de contratación" (`?anio=`). Saldo, estatus y tasa se leen al cierre del **periodo compartido**, con el mes indicado en el subtítulo. Antes el explorador usaba siempre el último corte: era un bug de consistencia con Inicio y el expediente.
- **Saldo, amortización e intereses no se mezclan.**
  - El explorador muestra existencias al cierre; el monto contratado va como referencia en otra línea ("de $806.0 M contratados").
  - La disposición separa capital, intereses, tasa y saldo posterior.
  - En la consulta, "Capital + intereses" muestra capital e intereses en columnas propias junto al total.
- **La disposición se alinea al corte.** Antes mostraba el "saldo actual" del último pago registrado. Ahora muestra el saldo al cierre del periodo compartido y los pagos hasta ese cierre, e indica cuántos posteriores no se muestran.
- **Nada inventado.**
  - La columna de disposiciones dice "3 de 9" cuando el archivo fuente registra 9 y el prototipo tiene datos de 3.
  - Las disposiciones sin importes no son clicables.

## Recorridos probados (navegador, Playwright)

**R1 · Criterio de aceptación, desde un saldo agregado** (periodo junio 2025):

1. Inicio → tabla "Por acreedor" → **Banamex** → explorador `?banco=Banamex&vista=creditos`, 3 créditos, saldo "al cierre de junio de 2025".
2. Ordenar por saldo → `orden=saldo:asc` en la URL.
3. Abrir crédito → migas `Inicio › Deuda y expedientes › Bancos, créditos y disposiciones › Banamex › Banamex BX 120`.
4. Chip **Disposiciones** → abrir disposición: saldo al cierre de junio de 2025.
5. Miga **Banamex** → regresa al explorador con el **orden conservado**.
6. "Todos los bancos" → resumen. Miga **Inicio** → el mismo periodo (junio 2025).

**R2 · Búsqueda recordada:**

1. Explorador con estatus Vigente y búsqueda "BX" → crédito → disposición.
2. Miga "Bancos, créditos y disposiciones" → `?estatus=Vigente&vista=creditos&q=BX`, con los chips de filtro visibles.
3. El botón Atrás del navegador regresa a la disposición.

**R3 · Flujos desde Inicio:**

1. Inicio → "Intereses pagados por banco" → consulta ejecutada sola. El total ($5,203,361.93) **coincide con Inicio**.
2. Fila **BBVA** → explorador filtrado. Atrás → la consulta se restaura.
3. Crédito BBVA 806 → "Pagos de este crédito en el periodo" → fila resaltada con capital $7,306,122.44 + intereses $1,500,190.47 = $8,806,312.91.

**Otros:**

- `npm test`: **155/155**. Nuevas: `utils/orden.test.ts` (orden numérico y en español, serialización) y `navegacion/contexto.test.ts` (búsqueda recordada sin el periodo; regreso al banco conservando filtros; migas).
- `npm run build`: OK.
- Sin errores de consola en los recorridos.
- 1280 px: la tabla de créditos cabe completa (sin desplazamiento).
- 360 px: sin scroll horizontal en el explorador (bancos y créditos), la disposición y la consulta.

## Riesgos y pendientes

- La búsqueda recordada vive en la pestaña (sessionStorage). Una pestaña nueva empieza sin ella.
- La consulta no filtra por banco o crédito (el motor no lo soporta): agrupa y **resalta**. Filtrar requeriría ampliar el motor, lo cual quedó fuera por la regla de no crear otra fuente de cálculos.
- El orden de la vista de créditos (`orden=`) se queda en la URL al pasar al resumen por banco, que usa su propio orden (`ordenBancos=`). No tiene efecto visible.
- Validar con Geovanni: si el resumen por banco debe ser la vista inicial del explorador, como ahora cuando no hay banco ni búsqueda, y si la referencia "de $X M contratados" es útil.
