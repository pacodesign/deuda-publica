# Fuentes oficiales · Sistema de Alertas (SHCP)

Copias de los archivos publicados por SHCP en el sitio de Disciplina Financiera, usados por la pantalla **Sistema de Alertas** (B01) y, después, por el comparativo entre estados (B02).

- **Página:** https://www.disciplinafinanciera.hacienda.gob.mx/es/DISCIPLINA_FINANCIERA/Entidades_Federativas_2026
- **Descarga:** 21 de octubre de 2026. El certificado TLS del sitio no se pudo verificar desde el equipo de trabajo; la descarga se hizo sin esa verificación y se registra el SHA-256 de cada archivo.
- **Uso en el prototipo:** `npm run datos:sda` transcribe estos archivos a `src/data/sda/datos-shcp.json`. No se corrige ni se recalcula ningún valor publicado.

| Archivo local | Archivo original en SHCP | SHA-256 |
|---|---|---|
| `SdA_2026_1T_resultado_entidades.xlsx` | `2026/1T/Resultado SdA Entidades Federativas.xlsx` | `6c2f71000f5a87e280938bfd2ae44a013b0e7568b4a9a60d3be04a66dcb11f40` |
| `SdA_2026_1T_variables_campeche.xlsx` | `2026/1T/CAMPECHE_2026_1T.xlsx` | `54206551d90f1f206d4f46208b19d8a085901bbb1bd18fd6b9fc84160f111f9f` |
| `SdA_2026_2T_resultado_entidades.xlsx` | `2026/2T/Resultado SdA Entidades Federativas.xlsx` | `ada72d2140d38ef5b50e984c1e7bc40ba003fd0da3d9ad6bd0483b66b8c0d81f` |
| `SdA_2026_2T_variables_campeche.xlsx` | `2026/2T/CAMPECHE_2026_2T.xlsx` | `418d3171588751fbad9f77cb3a460fa18e7ad93d116009f3b769a431759bbeac` |

Ruta base de los originales: `https://www.disciplinafinanciera.hacienda.gob.mx/work/models/DISCIPLINA_FINANCIERA/Documentos/SistemaAlertas/`

## Advertencias

- Los archivos de resultados traen **códigos** (1, 2, 3) sin leyenda. Las etiquetas (Bajo/Medio/Alto; Sostenible/En observación/Elevado) se deducen de los valores publicados y se marcan como deducidas.
- SHCP aclara que la veracidad de la información es responsabilidad de cada entidad.
- Las mediciones trimestrales son de seguimiento; la de Cuenta Pública es la vinculante para el techo de financiamiento neto.
- Los archivos de variables de 1T y 2T reportan **ILD distinto para los mismos trimestres** (3T 2025 y 1T 2026). Pendiente de aclarar (P-04).
