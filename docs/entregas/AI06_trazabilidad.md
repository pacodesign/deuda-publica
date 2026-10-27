# AI06 · Trazabilidad y conciliación de cifras

**Estado:** implementado en rama `feat/deuda-trazabilidad` (creada desde `feat/deuda-consistencia-temporal`). QA técnico automatizado OK; **falta revisión interna**. Nada de esto valida institucionalmente los datos: todo sigue siendo de demostración.
**Fecha:** 2026-10-27 · **Commit:** `1690d33`

## 1. Auditoría de la trazabilidad existente

| Tramo | Antes | Hallazgo |
|---|---|---|
| Saldo total → créditos | Composición por acreedor/banca; sin desglose explícito del total | No había forma de ver qué suma da el total |
| Crédito → disposiciones | Tabla de disposiciones con saldo al corte | Ya marcaba "sin importes" para las registradas sin datos (5 créditos) |
| Disposición → pago → origen | "Ver origen": archivo, hoja y corte de carga de cada pago | Correcto (475/475 pagos con archivo de origen) |
| Expediente | 36 campos con origen (archivo fuente, prototipo, derivado, pendiente) | Correcto |
| Formato 02 → plataforma | Conciliación: saldo plataforma, consolidado, diferencia y un texto | **El texto afirmaba** que toda la diferencia eran bonos cupón cero, sin comprobarlo. La columna "Dif. conciliación" se declaraba "redondeo de centavos" como hecho |
| SHCP | Dato oficial separado del recálculo propio | Correcto (B01) |

**Mediciones** (sin modificar datos):
- **Residuo de la conciliación del Formato 02** (diferencia − bonos cupón cero): 0 al centavo en 2T 2024, 2T 2025, 2T 2026 y 3T 2026. Lo que había era ruido de punto flotante de 0.00000012 pesos.
- **Diferencias por crédito** (saldo al corte − saldo anterior − flujos): de −$0.07 a +$0.06, en 7 créditos.
- **Saldo de cada crédito**: igual a la suma de sus disposiciones con datos.

## 2. Mejoras de interfaz

- **Panel "¿De dónde sale?"** (`src/components/trazabilidad/PanelTrazabilidad.tsx`). Muestra:
  - valor y estado (con su criterio);
  - origen: simulado, publicado o calculado, y siempre "No validado por SAFIN";
  - periodo, unidad, fuente de los insumos y regla de cálculo;
  - componentes con su fuente y enlace al detalle;
  - suma, total y **diferencia sin ajustar** (resaltada si no es cero);
  - faltantes conocidos como etiqueta, nunca como cero;
  - en el saldo total, **"¿Por qué difiere del Formato 02?"** con la conciliación paso a paso y enlace al formato.
- **Inicio:** "¿De dónde sale este saldo?" (por crédito, más la conciliación con el Formato 02 cuando tiene el mismo corte; si no, lo explica). "Composición" en capital e intereses (pagos por crédito en los meses del periodo).
- **Expediente del crédito:** "Composición por disposición" en el saldo. Lista las 9 disposiciones de BBVA 806, 6 de ellas "sin importes".
- **Formato 02** (pantalla y PDF): el bloque de conciliación pasa a pasos. Saldo plataforma − exclusión metodológica (bonos cupón cero, nota 3) = esperado → consolidado → diferencia no explicada. Luego las diferencias por crédito y el estado. La explicación **se calcula**: si quedara un residuo, el texto lo diría con su monto.

## 3. Puntos de trazabilidad

| Cifra | Se compone de | Acceso al detalle |
|---|---|---|
| Saldo insoluto total (Inicio) | Saldo de cada crédito al mismo corte | Cada crédito → expediente |
| Capital / intereses del periodo | Pagos de cada crédito en los meses del periodo | Cada crédito → disposiciones → pagos → "Ver origen" |
| Saldo de un crédito | Saldo de cada disposición al corte (+ registradas sin importes) | Cada disposición → movimientos |
| Consolidado del Formato 02 | Saldo plataforma − secciones que el formato no suma | Formato 02 y saldo total |

## 4. Reglas aplicadas (documentadas en el código y aquí)

1. **Comparación al centavo.** Los importes se expresan en pesos con dos decimales (nota metodológica 4). Dos cifras coinciden si son iguales redondeadas a centavos. Es la precisión de la unidad, **no una tolerancia nueva**, y no se aplica ninguna otra.
2. **Estados del dato**, con criterios objetivos:
   - *Verificable en el prototipo*: el total es igual, al centavo, a la suma de sus componentes, y ningún componente tiene faltantes conocidos. **No significa validado por SAFIN.**
   - *Pendiente de validación*: diferencia distinta de cero o faltante conocido (disposiciones registradas en el archivo fuente sin importes, o solo en datos de ejemplo).
   - *Sin información*: no hay corte en el periodo consultado.
3. **Origen**: *simulado* (datos de demostración), *publicado* (fuente oficial, p. ej. SHCP) o *calculado* (derivado por el prototipo).
4. **Exclusiones metodológicas** del Formato 02: las secciones con `sumaEnConsolidado = false` (bonos cupón cero, nota 3). El municipal y la deuda indirecta tampoco se suman y se muestran aparte.
5. **Diferencias y advertencias.** Ninguna diferencia se ajusta; se muestra con su monto. Ninguna advertencia se convierte en aprobación: el estado "verificable" convive siempre con "No validado por SAFIN".

## 5. Diferencias y reglas pendientes de confirmación

| Tema | Situación | Con quién |
|---|---|---|
| Diferencias por crédito de centavos (−$0.07 a +$0.06) | El modelo las atribuye al redondeo de los pagos. **No confirmado**: se muestran sin ajustar y dejan la conciliación "pendiente" | SAFIN / Geovanni |
| Exclusión de bonos cupón cero del consolidado | Regla de la nota 3 del formato. Sin confirmar si aplica igual en el resto de los reportes | Geovanni |
| Saldos con disposiciones faltantes | 5 créditos con disposiciones registradas sin importes: saldo y flujos pueden estar incompletos | Área / archivos fuente |
| Precisión al centavo | Supuesto tomado de la nota metodológica 4; confirmar si SAFIN concilia con otra regla | SAFIN |
| Descuentos y revaluaciones (F02) | Sin fuente; se muestran "—" y no se presentan como cero | SAFIN |

## 6. Pruebas (sin datos inventados)

- `npm test`: **200/200**. Son 16 nuevas en `src/data/trazabilidad.test.ts`, todas con datos del prototipo:
  - El saldo total se reconstruye exactamente con los créditos (3 periodos), con enlaces y fuente.
  - Queda "pendiente" por un faltante conocido (BBVA 806: 6 de 9).
  - Sin corte, "sin información".
  - Capital e intereses = suma de pagos por crédito (3 periodos); el periodo parcial avisa.
  - Crédito sin faltantes = verificable; BBVA 806 lista 6 "sin importes", nunca 0.
  - Formato 02: la exclusión es exactamente la diferencia y el residuo es 0 en 3 trimestres; las diferencias por crédito dejan la conciliación pendiente; 2T 2024 avisa que no hay saldo anterior.
  - **Estados de error**, sobre una **copia alterada** solo para la prueba: un total +$12.34 y un consolidado −$5.50 se muestran sin ajustar, con su motivo.
- `npm run build`: OK.
- En navegador:
  - El panel del saldo en Inicio (2T 2026) muestra "Pendiente de validación · 5 componentes con faltantes".
  - Del componente BBVA 806 se llega al expediente con el periodo conservado, y de ahí a la composición por disposición.
  - La conciliación del Formato 02 da residuo $0.00 y 7 diferencias por crédito (total −$0.04).
  - Sin errores de consola. A 360 px no hay desborde (el elemento que aparece es la marca de agua recortada).
