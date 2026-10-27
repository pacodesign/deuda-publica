# DS01 · Design system (Material 3) en toda la UI

**Estado:** implementado en rama `feat/deuda-design-system` (creada desde `feat/deuda-iteracion-C`). QA técnico automatizado OK; **falta revisión interna**. No validado por SAFIN.
**Fecha:** 2026-10-27

## Qué se hizo

Se tomó el design system del proyecto SMA Residuos (`src/design-system`: tokens M3, tema generado desde semillas, 37 componentes) y se aplicó a todas las pantallas del prototipo.

| Fase | Contenido | Commit |
|---|---|---|
| F0 | Design system copiado (sin `BrandLogo`), React 19, Outfit + Material Symbols, `ThemeProvider`, semillas federales; Tailwind sin hex, con colores = roles M3; tema papel para documentos e impresión | `bdf1463` |
| F1 | Shell: barra superior, NavigationList / Drawer, selector Claro · Oscuro · Sistema, título de página, "Saltar al contenido" | F1 |
| F2 | Primitivas sobre el DS (StatCard→Tile, Alert, EmptyState, Select, Tag, panel lateral, DataTable) y nuevo **SegmentedButton** | F2 |
| F3 | Todas las pantallas en BentoGrid/Tile: Inicio, Composición, Deuda (explorador, expediente, disposición), Sistema de Alertas y comparativo, Costo, Proyección, Pagos, Histórico, Cargas, Fichas, Reportes (catálogo, ejecutivo, formatos, sección) y Captura municipal | varios |
| F4 | Gráficas con tokens; paleta oscura validada; exportaciones en papel con Outfit incrustada | F4 |
| F5 | Sin desborde horizontal a 360 px; verificación de impresión desde modo oscuro; documentación | `ce4c639` + docs |

## Decisiones (aprobadas por Paco Reyes, 2026-10-27)

1. **Paleta federal:** primary guinda `#9F2241`, secondary verde `#235B4E`, tertiary dorado `#BC955C`; semánticos (éxito, advertencia, error, info) iguales a SMA.
2. **Migración completa por fases:** pantallas con componentes del DS; Tailwind solo para layout.
3. **Modo oscuro con selector.** Documentos, impresión, PDF, Excel y PNG/SVG siempre en claro.

## Lo que no cambió

- Cálculos, datos, periodos y reglas de negocio: **las 143 pruebas siguen pasando** sin modificarse.
- Leyendas BORRADOR / NO OFICIAL, marcas de demostración, separación de datos oficiales SHCP y simulación.
- No se agregaron logotipos (el del SMA no se copió); los espacios de logotipo y firma siguen "pendientes de autorización".

## Verificación

- `npm test`: 143/143. `npm run build`: OK.
- Capturas en claro y oscuro a 1280 px de todas las rutas; barrido a 360 px de 16 rutas: sin scroll horizontal.
- Impresión a PDF desde modo oscuro: el documento sale en papel claro (paleta clara en gráficas).
- Exportación PNG desde modo oscuro: fondo blanco, paleta clara y fuente Outfit.
- Paleta oscura de gráficas validada con `validate_palette.js` (ver `docs/DESIGN_SYSTEM.md` §13.2).

## Pendientes / riesgos

- **Por revisar en la revisión interna:** densidad (tipografía M3 más grande que la anterior), navegación lateral, tema oscuro.
- Contraste < 3:1 del slot 6 en claro y del slot 1 en oscuro: se compensa con leyenda con valores y tabla; revisar si se prefiere otro tono.
- El catálogo visual (UI Kit) de SMA no se incluyó.
- Las tablas de documentos (Formato 02, reporte) conservan su tipografía compacta para impresión.
- No hay PR a `main`: la rama se integra después de A → B → C, cuando se apruebe la revisión.
