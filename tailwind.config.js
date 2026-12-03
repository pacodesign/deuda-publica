/**
 * Tailwind solo para layout (grid, flex, gap, tamaños). El color, la tipografía, la forma y la
 * elevación vienen del design system (src/design-system): cada color es un rol M3
 * (`var(--md-sys-color-*)`), así claro/oscuro y la marca se generan desde brand.config.ts.
 * No hay hex aquí: no agregar colores fuera de estos roles.
 */
const rol = (v) => `color-mix(in srgb, var(${v}) calc(<alpha-value> * 100%), transparent)`
const sys = (nombre) => rol(`--md-sys-color-${nombre}`)

const acento = (k) => ({
  [k]: sys(k),
  [`on-${k}`]: sys(`on-${k}`),
  [`${k}-container`]: sys(`${k}-container`),
  [`on-${k}-container`]: sys(`on-${k}-container`),
})

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      inherit: 'inherit',
      ...acento('primary'),
      ...acento('secondary'),
      ...acento('tertiary'),
      ...acento('error'),
      ...acento('success'),
      ...acento('warning'),
      ...acento('info'),
      surface: sys('surface'),
      'on-surface': sys('on-surface'),
      'on-surface-variant': sys('on-surface-variant'),
      'surface-container-lowest': sys('surface-container-lowest'),
      'surface-container-low': sys('surface-container-low'),
      'surface-container': sys('surface-container'),
      'surface-container-high': sys('surface-container-high'),
      'surface-container-highest': sys('surface-container-highest'),
      'inverse-surface': sys('inverse-surface'),
      'inverse-on-surface': sys('inverse-on-surface'),
      outline: sys('outline'),
      'outline-variant': sys('outline-variant'),
      scrim: sys('scrim'),
      /* Lenguaje bento: lienzo (nivel 0) y tile (nivel 1). */
      canvas: rol('--ds-color-canvas'),
      tile: rol('--ds-color-tile'),
      'tile-tonal': rol('--ds-color-tile-tonal'),
      /* Divisores de tabla (sutiles). */
      'divider-tabla': rol('--ds-color-divider-tabla'),
    },
    fontFamily: {
      sans: ['var(--md-ref-typeface-plain)'],
      mono: ['var(--md-ref-typeface-mono)'],
    },
    extend: {
      borderRadius: {
        tile: 'var(--ds-container-radius)',
        nested: 'var(--ds-container-radius-nested)',
      },
      boxShadow: {
        panel: 'var(--md-sys-elevation-level1)',
        'ds-1': 'var(--md-sys-elevation-level1)',
        'ds-2': 'var(--md-sys-elevation-level2)',
        'ds-3': 'var(--md-sys-elevation-level3)',
      },
    },
  },
  plugins: [],
}
