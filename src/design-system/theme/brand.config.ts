/**
 * ÚNICA FUENTE DE VERDAD DEL COLOR.
 *
 * Cambiar cualquier `seed` aquí regenera todas las paletas tonales y todos los
 * roles de color M3 (claro y oscuro) que consumen los componentes del UI Kit.
 * Ningún componente debe usar un hex directo: siempre `var(--md-sys-color-*)`.
 */

export interface PaletteSeed {
  /** Color institucional de origen (hex). */
  seed: string;
  /**
   * Fidelidad de marca: en modo claro el rol principal (`primary`, `secondary`…)
   * usa el tono exacto del seed en lugar del tono 40 estándar de M3, siempre que
   * mantenga contraste ≥ 4.5:1 con blanco. Si no lo cumple, se usa T40.
   */
  fidelity?: boolean;
  /**
   * Croma fijo de la paleta (opcional). Conserva el matiz del seed pero suaviza toda la escala tonal;
   * útil para colores semánticos que no deben competir con la marca (ej. éxito en tono pastel).
   */
  chroma?: number;
}

export interface NeutralConfig {
  /** De qué paleta toma el matiz el gris. `null` = gris puro (sin tinte). */
  tintFrom: 'primary' | 'secondary' | 'tertiary' | null;
  /** Croma de la paleta neutral (superficies, texto). 0 = gris puro, 2–6 = tinte sutil. */
  chroma: number;
  /** Croma de la paleta neutral-variant (outline, surface-variant). */
  variantChroma: number;
}

export interface BrandConfig {
  primary: PaletteSeed;
  secondary: PaletteSeed;
  tertiary: PaletteSeed;
  error: PaletteSeed;
  /** Colores semánticos extra (no existen en M3 base, se generan con la misma lógica). */
  success: PaletteSeed;
  warning: PaletteSeed;
  info: PaletteSeed;
  neutral: NeutralConfig;
}

export const brandConfig: BrandConfig = {
  primary: { seed: '#9F2241', fidelity: true }, // Guinda institucional (identidad del Gobierno Federal)
  secondary: { seed: '#235B4E', fidelity: true }, // Verde institucional federal
  tertiary: { seed: '#BC955C' }, // Dorado institucional federal
  // Bermellón: separado perceptualmente del guinda (ΔE 18) y del naranja de advertencia (ΔE 20). AA con blanco (5.4:1).
  error: { seed: '#C93100', fidelity: true },
  // Verde salvia en tono pastel: el verde institucional (#78B52F, matiz lima) resaltaba demasiado en badges.
  success: { seed: '#4E9A6E', chroma: 24 },
  warning: { seed: '#ED8119' }, // Naranja institucional
  info: { seed: '#2B6CB0' }, // Azul informativo (neutral respecto a la marca)
  neutral: {
    // Gris puro: fondo, superficies, bordes y texto secundario sin tinte de la marca.
    tintFrom: null,
    chroma: 2,
    variantChroma: 4,
  },
};

/** Colores institucionales en crudo, para logotipos o ilustraciones. No usar en UI. */
export const brandRaw = {
  guinda: '#9F2241',
  guindaOscuro: '#691C32',
  verde: '#235B4E',
  dorado: '#BC955C',
  doradoClaro: '#DDC9A3',
  gris: '#98989A',
} as const;
