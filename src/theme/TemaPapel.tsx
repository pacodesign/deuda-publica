import { useInsertionEffect } from 'react'
import { useTheme } from '@ds/index'

/**
 * Extensión del prototipo sobre el tema del design system: los documentos (vista previa de PDF,
 * clase `.ds-papel`) y la impresión usan siempre los roles del modo claro, aunque la app esté en oscuro.
 * Las variables de lienzo y tile del bento también se fijan en claro dentro del papel.
 */
export function TemaPapel() {
  const { theme } = useTheme()
  useInsertionEffect(() => {
    let el = document.getElementById('ds-theme-papel') as HTMLStyleElement | null
    if (!el) {
      el = document.createElement('style')
      el.id = 'ds-theme-papel'
      document.head.appendChild(el)
    }
    const claro = Object.entries(theme.light)
      .map(([k, v]) => `  --md-sys-color-${k}: ${v};`)
      .join('\n')
    const bento = `  --ds-color-canvas: var(--md-sys-color-surface-container-lowest);
  --ds-color-tile: var(--md-sys-color-surface-container-lowest);
  --ds-color-tile-tonal: var(--md-sys-color-surface-container-high);`
    el.textContent = `.ds-papel {\n  color-scheme: light;\n${claro}\n${bento}\n  color: var(--md-sys-color-on-surface);\n}
@media print {\n  :root, :root[data-theme] {\n  color-scheme: light;\n${claro}\n${bento}\n  }\n}`
  }, [theme])
  return null
}
