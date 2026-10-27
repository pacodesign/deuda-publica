# AI07 · Deuda estatal y municipal: universos separados

**Estado:** implementado en rama `feat/deuda-universos` (creada desde `feat/deuda-trazabilidad`). QA técnico automatizado OK; **falta revisión interna y validación institucional**. El flujo municipal sigue siendo una propuesta conceptual con datos simulados.
**Fecha:** 2026-10-27 · **Commits:** `677ab0a` (limpieza) · `b2a68d5`

## 1. Cómo estaba representado

| Universo | Dónde vive | Datos | Problema |
|---|---|---|---|
| Deuda del **Poder Ejecutivo** | Inicio, Composición, Deuda, Costo, Proyección, Histórico, Reportes | 10 créditos de demostración | Ninguna vista decía que era solo el Ejecutivo: el "saldo total" podía leerse como deuda de todo el estado, municipios incluidos |
| **Entidad federativa (SHCP)** | Sistema de Alertas | Publicaciones oficiales | Su alcance lo define SHCP y puede no coincidir con los créditos del Ejecutivo del prototipo |
| **Municipios** | `/municipal` (captura, revisión, consolidado) y apartado del Formato 02 | Capturas simuladas en el navegador | Separado en el cálculo (no se suma), pero el menú lo presentaba como una opción más de "gestión" |

Las reglas de cálculo ya estaban separadas: el Formato 02 no suma lo municipal y ninguna pantalla estatal lee capturas municipales. **No se cambiaron.**

## 2. Cambios de interfaz

- **Universo declarado por ruta.** `src/navegacion/universos.ts` define tres universos con *alcance* y *exclusiones*. Cada ruta de `mapa.ts` declara el suyo.
- **Etiqueta de universo** junto al título de cada página: "Universo: Deuda estatal · Poder Ejecutivo", "Entidad federativa · definición SHCP" o "Municipios · flujo conceptual simulado". Lleva icono y texto, no depende solo del color.
- **Inicio:** aviso "Estás consultando: Deuda estatal · Poder Ejecutivo".
  - Explica qué incluye y que **no incluye** municipios, paraestatales ni deuda indirecta: *no es un consolidado estatal + municipal*.
  - Botón "Municipios · flujo conceptual".
  - El dato principal se llama "Saldo insoluto total · deuda estatal".
- **Menú:** el grupo pasa a "Municipios · flujo conceptual", con tres accesos a vistas que ya existían:
  - Bandeja del coordinador SAFIN.
  - Consolidado municipal (simulado), en `?vista=consolidado`.
  - Vista del enlace municipal, en `?rol=enlace`.

  Las migas y el elemento activo siguen el parámetro, y la barra lateral desplaza el destino activo para que siempre quede visible.
- **Módulo municipal:**
  - Aviso de universo: no se suma a la deuda estatal ni aparece en Inicio; en el Formato 02 va como apartado separado.
  - Botón "Ir a la deuda estatal".
  - Se conserva el aviso de flujo conceptual.
  - Ficha desplegable "Cómo funciona esta propuesta": roles conceptuales, pasos y los 7 estados **ya implementados**.
- **Documentos y gráficas:**
  - Las advertencias del PDF y la portada del Excel indican el universo: secciones y reporte ejecutivo; Formato 01 y 02 ("lo municipal va aparte y no se suma"); consolidado municipal ("no se suma a la deuda estatal").
  - El pie de las gráficas de demostración dice "Deuda estatal (Poder Ejecutivo)".

**No hay segmentación tipo interruptor "Estado | Municipios"** sobre las mismas pantallas. La información municipal no es suficiente para eso: son capturas simuladas en el navegador, sin cortes ni créditos equivalentes. Un interruptor sugeriría que ambos universos se consultan con la misma profundidad y confiabilidad. Se separan por módulo, menú y etiqueta.

## 3. Mapa de navegación municipal

```
Inicio (deuda estatal)
  └─ [Municipios · flujo conceptual]  ─────────────────────────────┐
Menú · Municipios · flujo conceptual                              │
  ├─ Bandeja del coordinador SAFIN        /municipal               ◄┘
  │     ├─ Periodos de reporte (abrir mes)
  │     ├─ Bandeja por municipio y estado → Revisar → Observar y devolver / Validar / Congelar
  │     ├─ Preparar invitación (texto, no se envía)
  │     └─ Datos de demostración (cargar escenario / restablecer)
  ├─ Consolidado municipal (simulado)     /municipal?vista=consolidado
  │     └─ Mensual / trimestral · PDF y Excel (BORRADOR) · solo validadas o congeladas
  └─ Vista del enlace municipal           /municipal?rol=enlace[&municipio=…&mes=…]
        └─ Municipio y periodo → Declaración → Obligaciones → Revisión y envío (simulado)

Salidas del módulo
  ├─ "Ir a la deuda estatal" → Inicio
  └─ Formato 02 (Reportes) → apartado "Deuda de los ayuntamientos sin aval…" (no se suma al consolidado)
```

## 4. Decisiones que requieren validación institucional

| # | Decisión | Por qué importa | Con quién |
|---|---|---|---|
| 1 | Alcance de la "deuda estatal": ¿solo el Poder Ejecutivo (deuda directa)? ¿Entran paraestatales y deuda indirecta? | Hoy solo el Ejecutivo; paraestatal e indirecta aparecen en el Formato 02 como "sin información" | SAFIN |
| 2 | ¿Los bonos cupón cero son deuda estatal para efectos de consulta? | Inicio los incluye; el Formato 02 los excluye del consolidado (nota 3) | Geovanni |
| 3 | Alcance de la "entidad federativa" de SHCP frente a los créditos del Ejecutivo | El Sistema de Alertas puede incluir entes que el prototipo no tiene; hoy se mantienen separados | Víctor / Julia |
| 4 | Si la deuda municipal debe tener **consulta** propia (saldos y créditos) y no solo captura | Hasta entonces, sin interruptor Estado / Municipios | SAFIN |
| 5 | Roles del flujo municipal (coordinador SAFIN, enlace municipal), periodicidad, campos y obligatoriedad | Siguen siendo hipótesis (C01/C02) | SAFIN / municipios |
| 6 | Catálogo de municipios (13) y nombre del área responsable en cada ayuntamiento | Se usa "Enlace municipal"; no se infiere otro nombre | SAFIN |
| 7 | Si algún reporte institucional debe consolidar estatal + municipal | Hoy ninguno lo hace; el Formato 02 los muestra por separado | SAFIN |

## 5. Pruebas

- `npm test`: **203/203**. Las 3 nuevas:
  - `universos.test.ts`: el escenario municipal llena el apartado del Formato 02 pero **no cambia** su consolidado ni su conciliación, y el saldo estatal sigue igual. Además, solo `/municipal` es del universo municipal y cada universo declara sus exclusiones.
  - `mapa.test.ts`: universo por ruta, destino activo y migas de las vistas municipales.
- `npm run build`: OK.
- En navegador:
  - Con el escenario municipal cargado (5 municipios, 2 completos), el saldo estatal de Inicio ($1,136,120,264.15) y el consolidado del Formato 02 ($786,120,264.15) no cambian. El apartado municipal sí aparece.
  - Al terminar se restablecieron los datos de demostración.
  - Destino activo visible en el menú en las 3 vistas municipales.
  - A 360 px no hay desborde. Sin errores de consola.

## 6. Limpieza incluida

En `677ab0a` se eliminan 4 copias duplicadas (`* 2.ts/tsx`) que se subieron por error en `ce4c639` (rama del design system). Tres eran idénticas y una era una versión vieja de `useRouteFocus`; ningún archivo las importaba.
