# Entrega B01 · Indicadores del Sistema de Alertas

| Campo | Valor |
|---|---|
| Iteración | B — Valor estratégico interpretable |
| Prompt | `docs/paquete_estrategia/prompt_B01_sistema_alertas.md` |
| Fecha | 21 de octubre de 2026 |
| Rama | `feat/deuda-iteracion-B` (creada desde `feat/deuda-iteracion-A`; sin PR a `main`) |
| Commits | `6bf37ce` … `86ca165` |
| Estado | **Implementado en rama** — QA técnico automatizado OK. Falta revisión interna y validación con Víctor y Julia. |

> A diferencia del resto del prototipo, esta pantalla usa **datos oficiales publicados por SHCP**. Se etiquetan así y se mantienen separados de los datos de demostración.

---

## 1. Problema que atiende

En la conversación del 20 de octubre, Víctor propuso incorporar los indicadores del Sistema de Alertas con interpretación relativa, siempre que la fuente sea reproducible. El prompt pide distinguir el **dato oficial publicado** de cualquier **estimación propia**, y no mostrar semáforos ni umbrales que no estén corroborados.

## 2. Situación antes del cambio (auditoría)

- El prototipo no tenía nada del Sistema de Alertas.
- El handover define fórmulas, umbrales y regla de clasificación (`07_reglas_de_calculo.md` §5–6), pero sus pendientes marcan como **no confirmados** los umbrales (P-01), el trato del bono cupón cero (P-02), los refinanciamientos (P-03) y la composición del ILD (P-04).
- El mock de Víctor trae valores de Campeche 2T 2026 transcritos, sin el archivo fuente.

## 3. Fuente oficial

Se descargaron del sitio de Disciplina Financiera de SHCP los archivos de **1T y 2T 2026**: resultado de las 31 entidades y variables de Campeche. Están en `docs/fuentes/shcp/` con su SHA-256, URL original y fecha de descarga (ver el `README.md` de esa carpeta). `npm run datos:sda` los transcribe a `src/data/sda/datos-shcp.json` sin modificar valores.

| Campeche (publicado por SHCP) | Ind. 1 DyO/ILD | Ind. 2 SDyPI/ILD | Ind. 3 OCPyPC/IT | Resultado |
|---|---|---|---|---|
| 1T 2026 | 18.8 % | 2.5 % | −26.9 % | código 1 (Sostenible, deducido) |
| 2T 2026 | 20.0 % | 2.7 % | −29.6 % | código 1 (Sostenible, deducido) |

Los valores de 2T coinciden con los del mock de Víctor.

## 4. Qué se añadió

### Pantalla "Sistema de Alertas" (`/alertas`)
- Selector de medición: **1T 2026, 2T 2026 y 3T 2026 · no publicado**. Un trimestre sin publicación muestra "aún no está publicado" y **ninguna estimación ni semáforo**.
- Aviso de fuente con título oficial, archivo con enlace, fecha de descarga y aclaración de que el archivo no indica fecha de publicación.
- **Resultado publicado** con su código y la nota de que la etiqueta es deducida y de que la medición trimestral es de seguimiento (la vinculante para el techo es la de Cuenta Pública).
- **Por indicador:**
  - Valor oficial publicado, en grande.
  - Rango publicado (código y etiqueta deducida).
  - Comparación con la medición anterior equivalente (2T contra 1T, en puntos porcentuales).
  - "Qué significa", numerador, denominador y ficha técnica (ⓘ).
  - **Recálculo propio** en un recuadro separado ("verificación, no oficial"), con diferencia en puntos, etiqueta "Se reproduce / No se reproduce" y el detalle de numerador y denominador en pesos.
- **Diferencias entre archivos de SHCP:** tabla con los trimestres que tienen ILD distinto según el archivo de cada medición.
- **Notas de la fuente:** responsabilidad de la entidad sobre la información y factor 0.5 para entes distintos de la administración centralizada.
- **Agregar al reporte:** suma el bloque al reporte ejecutivo de A04 (PDF y Excel).

### Bloque reportable "Sistema de Alertas"
- Tabla: indicador, publicado SHCP, rango publicado, recálculo propio, diferencia (pp) y si se reproduce, más el resultado.
- Desde el reporte ejecutivo usa la **última medición publicada** al cierre del periodo elegido y lo advierte si el trimestre aún no está publicado.
- Cuando el reporte incluye este bloque, las advertencias y la fuente del documento distinguen datos oficiales de SHCP y datos de demostración.

### Fichas técnicas
- Tres fichas nuevas (indicadores 1, 2 y 3) con definición, fórmula, fuente, periodicidad y notas.
- Los **umbrales del Reglamento** aparecen solo aquí, como referencia **pendiente de confirmar (P-01)**. La pantalla no calcula semáforo propio.

## 5. Resultado del recálculo propio

Se aplicaron las fórmulas del handover a las variables que SHCP publica para Campeche. **No se ajustó nada para forzar coincidencias.**

| Medición | Ind. 1 | Ind. 2 | Ind. 3 |
|---|---|---|---|
| 2T 2026 | 20.03 % · **se reproduce** | 2.66 % · **se reproduce** | −32.73 % · no se reproduce (−3.13 pp) |
| 1T 2026 | 14.96 % · no se reproduce (−3.84 pp) | 2.03 % · no se reproduce (−0.47 pp) | −26.98 % · no se reproduce (−0.08 pp) |

Criterio de "se reproduce": el recálculo redondeado a un decimal (como publica SHCP) es igual al valor publicado.

**Hallazgos para la metodología:**
1. Los archivos de variables de 1T y 2T reportan **ILD distinto para los mismos trimestres**: 3T 2025 $4,290.7 M contra $2,654.2 M; 1T 2026 $4,359.3 M contra $3,021.5 M. Explica por qué 1T no se reproduce con el mismo método (P-04).
2. El indicador 3 de 2T no se reproduce: probablemente cambia qué partidas de efectivo o de ingresos totales usa SHCP.
3. En los créditos de Banobras con bono cupón cero, SHCP reporta el saldo neto y anota el valor nominal en observaciones. Esto aporta evidencia para el pendiente P-02.

## 6. Archivos

| Archivo | Cambio |
|---|---|
| `docs/fuentes/shcp/*.xlsx`, `README.md` | **Nuevo.** Archivos oficiales con procedencia y SHA-256. |
| `scripts/extraer-sda.mjs`, `package.json` | **Nuevo.** Extracción reproducible (`npm run datos:sda`). |
| `src/data/sda/datos-shcp.json` | **Nuevo.** Transcripción de los archivos. |
| `src/data/sda/index.ts` (+ prueba) | **Nuevo.** Mediciones, periodos, códigos, recálculo y diferencias entre archivos. |
| `src/pages/SistemaAlertas.tsx` | **Nuevo.** Pantalla. |
| `src/data/fichasTecnicas.ts` | Tres fichas del Sistema de Alertas. |
| `src/data/reportes/bloques.ts` (+ prueba) | Bloque "Sistema de Alertas"; tipo de celda decimal. |
| `src/utils/excel.ts` (+ prueba), `TablaBloqueVista.tsx` | Formato decimal. |
| `src/pages/reportes/ReporteEjecutivo.tsx` | Advertencias y fuente cuando hay datos oficiales. |
| `src/App.tsx`, `Sidebar.tsx`, `routeTitles.ts` | Ruta y menú. |

## 7. Pruebas y verificación

| Verificación | Resultado |
|---|---|
| `npm test` (Vitest) | 67 de 67 pasan |
| `npm run build` | OK |
| Prueba automatizada en navegador | 2T 2026 con 2 indicadores reproducidos; 1T con 3 no reproducidos; 3T "aún no está publicado"; bloque agregado al reporte; PDF y Excel generados; 10 fichas en la página; sin errores en consola |

**Casos cubiertos por pruebas:**
- Valores publicados de Campeche 1T y 2T tal como los publica SHCP.
- 31 entidades por medición; Tlaxcala sin dato (no cero).
- Trimestre no publicado: sin medición ni recálculo.
- Periodo comparable: 2T contra 1T; 1T sin anterior cargado.
- Corte del prototipo → última medición publicada.
- Reproducción de ind1 e ind2 en 2T; no reproducción de 1T y de ind3 2T, con diferencia reportada.
- Detección de ILD distinto entre archivos.
- Numerador / denominador explican el valor propio.
- Bloque: usa la última medición, avisa si el trimestre no está publicado y devuelve null antes de 2026.
- Excel: cifras numéricas en todos los bloques.

## 8. Cómo verlo en local

```bash
npm install
npm run dev
```

| Caso | Enlace |
|---|---|
| Sistema de Alertas | http://localhost:5173/#/alertas |
| Fichas técnicas | http://localhost:5173/#/fichas |
| Reporte ejecutivo | http://localhost:5173/#/reportes/ejecutivo |

### Demo en 5 pasos
1. Abre **Sistema de Alertas**: medición 2T 2026, resultado publicado y los tres indicadores oficiales.
2. En el indicador 1, abre "Ver numerador y denominador": el recálculo da 20.03 % y se reproduce.
3. En el indicador 3, revisa por qué no se reproduce (−32.73 % contra −29.6 %).
4. Cambia a **1T 2026** y luego a **3T 2026 · no publicado**; baja a "Diferencias entre archivos de SHCP".
5. Vuelve a 2T, pulsa **Agregar al reporte** y abre **Para reporte**: el bloque sale en PDF y Excel con la fuente oficial.

## 9. Pendientes de validación (Víctor, Julia)

1. Metodología vigente de SHCP: qué partidas usa para el indicador 3 y para el ILD de doce meses en cada medición (P-04).
2. Por qué los archivos de 1T y 2T reportan ILD distinto para los mismos trimestres.
3. Leyenda oficial de los códigos de rango y resultado.
4. Umbrales vigentes (P-01) antes de mostrar distancias a umbral o semáforos.
5. ¿Se incorpora la medición de Cuenta Pública 2025 (vinculante)?
6. Interpretación relativa que quiere ver la dirección (por ejemplo, tendencia de varias mediciones).

## 10. Fuera de alcance de B01

- Comparativo entre entidades (B02, reutiliza estos mismos datos).
- Distancia a umbrales, techo de financiamiento y simulador (dependen de P-01 y de datos de ingresos).
- Descarga automática periódica desde SHCP (iteración D).
