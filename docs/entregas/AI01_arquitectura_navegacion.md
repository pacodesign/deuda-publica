# AI01 · Arquitectura de información y navegación

**Estado:** implementado en rama `feat/deuda-navegacion` (creada desde `feat/deuda-design-system`). QA técnico automatizado OK; **falta revisión interna**. No validado por SAFIN.
**Fecha:** 2026-10-27 · **Commit:** `0a9a476`

## 1. Cambios implementados

| Cambio | Dónde |
|---|---|
| Mapa de navegación como **fuente única** (grupos, títulos de página, migas). Reemplaza `utils/routeTitles.ts` y `layout/navegacion.ts` | `src/navegacion/mapa.ts` |
| **Menú agrupado por tareas**: un solo `<nav>` con encabezado por grupo. Se agregó la variante `groups` a `NavigationList` del design system (la lista plana sigue funcionando) | `src/design-system/components/NavigationList/` |
| **Reportes destacado y persistente**: botón tonal "Reportes" en la barra superior de todas las pantallas; con elementos seleccionados aparece "Reporte ejecutivo: N". En móvil, botón de icono con contador. También es un grupo propio del menú, con contador en "Reporte ejecutivo" | `src/components/layout/AppLayout.tsx` |
| **Migas de pan centralizadas** en el shell: Inicio › grupo › página › detalle. En Deuda siguen **banco → crédito → disposición**, y el banco enlaza al explorador filtrado. Se retiraron las migas locales de 4 páginas | `AppLayout.tsx`, `mapa.ts` |
| **Información contractual**: chips "Secciones del crédito" (Información contractual, Tasas, Costo, Disposiciones, Documentos) y enlace directo `?seccion=`. Desde la disposición: "Información contractual del crédito" y "Otras disposiciones" | `DetalleCredito.tsx`, `DetalleDisposicion.tsx` |
| **Vistas de profundidad conectadas**: KPIs de Inicio (composición, créditos, pagos); barras de composición de Inicio (tipo de banca y banco → explorador filtrado); desglose de Histórico (banco, tipo y crédito); desglose de la dona por acreedor (créditos del banco y expediente de cada crédito) | `Inicio.tsx`, `Historico.tsx`, `GraficaDeBloque.tsx`, `StatCard`, `RankedBarList` |
| **Filtros del explorador en la URL** (`?banco=`, `?tipo=`, `?estatus=`, `?anio=`): enlazables y se conservan al volver | `ExploradorDeuda.tsx` |
| **Comparativo interestatal enlazable** (`/alertas?vista=comparativo`): la pestaña se sincroniza con la URL | `SistemaAlertas.tsx` |
| **Foco inicial**: el doble montaje de StrictMode movía el foco al contenido al cargar y el teclado se saltaba la barra y el menú. Corregido | `src/shared/useRouteFocus.ts` |

No se modificaron fórmulas, datos ni reglas de negocio. No se duplicaron páginas: cada destino nuevo del menú es una ruta existente o un parámetro de una ruta existente.

## 2. Mapa de navegación

### Anterior (menú plano, 12 entradas)

```
Inicio · Composición · Deuda · Sistema de Alertas · Costo financiero · Proyección · simulación
· Pagos · Histórico · Reportes · Cargas · Captura municipal · Fichas técnicas
(Comparativo interestatal: solo como pestaña dentro de Sistema de Alertas)
(Migas: solo en detalle de crédito/disposición y en 2 páginas de reportes, cada una a su manera)
```

### Nuevo (por tareas, 7 grupos)

```
Inicio                                   /                      panorama ejecutivo
Consulta y análisis
  ├─ Composición del saldo               /composicion
  └─ Saldos, pagos e intereses           /pagos
Deuda y expedientes
  └─ Bancos, créditos y disposiciones    /deuda
       └─ Banco                          /deuda?banco=…
            └─ Crédito                   /deuda/:creditoId   (+ ?seccion=expediente = información contractual)
                 └─ Disposición          /deuda/:creditoId/:disposicionId
Reportes                                 (además: botón persistente en la barra superior)
  ├─ Reportes institucionales            /reportes  → /reportes/:reporteId
  └─ Reporte ejecutivo                   /reportes/ejecutivo   (contador de elementos)
       (vista previa por sección: /reportes/seccion/:id, desde cada gráfica)
Inteligencia
  ├─ Sistema de Alertas                  /alertas
  ├─ Comparativo interestatal            /alertas?vista=comparativo
  ├─ Costo financiero                    /costo
  └─ Proyección · simulación             /proyeccion
Gestión municipal
  └─ Captura municipal · conceptual      /municipal   (?rol=enlace|coordinador)
Funciones auxiliares
  ├─ Histórico de cortes                 /historico
  ├─ Cargas de información               /cargas
  └─ Fichas técnicas                     /fichas
```

## 3. Rutas preservadas o redirigidas

**Ninguna ruta se eliminó ni se redirige.** Las 17 rutas de `App.tsx` siguen igual. La prueba `mapa.test.ts` verifica que cada una tenga título y grupo.

| Ruta | Estado | Grupo | Título de página |
|---|---|---|---|
| `/` | Preservada | Inicio | Inicio |
| `/composicion` | Preservada | Consulta y análisis | Composición de la deuda |
| `/pagos` | Preservada (nuevo nombre en menú: "Saldos, pagos e intereses") | Consulta y análisis | Saldos, pagos e intereses |
| `/deuda` | Preservada + parámetros `?banco ?tipo ?estatus ?anio` | Deuda y expedientes | Explorador de deuda |
| `/deuda/:creditoId` | Preservada + parámetro `?seccion=` | Deuda y expedientes | Detalle de crédito |
| `/deuda/:creditoId/:disposicionId` | Preservada | Deuda y expedientes | Detalle de disposición |
| `/reportes` | Preservada | Reportes | Reportes |
| `/reportes/ejecutivo` | Preservada (ahora en el menú) | Reportes | Reporte ejecutivo |
| `/reportes/seccion/:id` | Preservada | Reportes | Vista previa de sección |
| `/reportes/:reporteId` | Preservada | Reportes | Detalle de reporte |
| `/alertas` | Preservada + parámetro `?vista=comparativo` | Inteligencia | Sistema de Alertas |
| `/costo` | Preservada | Inteligencia | Costo financiero |
| `/proyeccion` | Preservada | Inteligencia | Proyección de pagos · simulación |
| `/municipal` | Preservada | Gestión municipal | Captura municipal · flujo conceptual |
| `/historico` | Preservada | Funciones auxiliares | Histórico |
| `/cargas` | Preservada | Funciones auxiliares | Cargas |
| `/fichas` | Preservada | Funciones auxiliares | Fichas técnicas |

Parámetro que cambió de nombre: el filtro "Periodo" (año de contratación) del explorador antes vivía solo en memoria; ahora es `?anio=` en la URL. `?periodo=` sigue siendo el periodo compartido de la plataforma.

## 4. Riesgos, pruebas y pendientes

**Pruebas**
- `npm test`: **149/149**. Son 6 nuevas en `src/navegacion/mapa.test.ts`: cobertura de las 17 rutas, destinos válidos, ids únicos, orden de grupos, comparativo como vista de Alertas y migas banco → crédito → disposición. `npm run build`: OK.
- En navegador (Playwright):
  - Orden de tabulación: Saltar al contenido → marca → Reportes → Apariencia → menú agrupado.
  - Enter en Reportes abre `/reportes`. Comparativo desde el menú abre la pestaña correcta y la marca como actual.
  - Enlace "Santander" en Inicio → explorador filtrado (1 crédito). "Información contractual del crédito" → `?seccion=expediente`, con la sección enfocada y visible bajo la barra.
- Barrido a 360 px (modo oscuro) de 11 rutas, incluidas las de detalle: sin scroll horizontal.

**Riesgos**
- El menú agrupado es más alto: en pantallas de menos de unos 900 px de alto, la lista lateral se desplaza (tiene su propio scroll).
- Se renombraron etiquetas del menú ("Saldos, pagos e intereses", "Bancos, créditos y disposiciones"). Conviene confirmarlas con los usuarios (Geovanni).
- Al navegar desde el menú no se conserva `?periodo=` en la URL, aunque el periodo sí se conserva en memoria. Así funcionaba antes.
- Los filtros del explorador ahora se guardan en la URL. Un enlace viejo sin parámetros muestra todo, como antes.

**Pendientes (no incluidos, por indicación de no rediseñar módulos internos)**
- Página de "Banco" como nivel propio: hoy el nivel banco es el explorador filtrado.
- Enlaces de profundidad en Costo financiero (ya enlaza a créditos), Proyección (exclusiones por crédito) y Consolidado municipal.
- Que la tabla de Composición por acreedor enlace a cada crédito (hoy el desglose está en la dona).
- Validar la arquitectura con usuarios y con la revisión interna. No hay PR a `main`.
