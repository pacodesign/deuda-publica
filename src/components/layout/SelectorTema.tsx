import { useRef, useState } from 'react'
import { IconButton, Popover, Radio, Text, useTheme, type ThemeMode } from '@ds/index'
import styles from './shell.module.css'

const OPCIONES: { valor: ThemeMode; etiqueta: string }[] = [
  { valor: 'light', etiqueta: 'Claro' },
  { valor: 'dark', etiqueta: 'Oscuro' },
  { valor: 'system', etiqueta: 'Igual que el sistema' },
]

const ICONO: Record<ThemeMode, string> = { light: 'light_mode', dark: 'dark_mode', system: 'contrast' }

/** Apariencia de la app (claro / oscuro / sistema). Los documentos e impresiones siempre salen en claro. */
export function SelectorTema() {
  const { mode, setMode } = useTheme()
  const [abierto, setAbierto] = useState(false)
  const ancla = useRef<HTMLButtonElement>(null)
  return (
    <div className="ds-popover-anchor">
      <IconButton
        ref={ancla}
        icon={ICONO[mode]}
        label="Apariencia"
        aria-expanded={abierto}
        aria-controls="popover-tema"
        onClick={() => setAbierto((v) => !v)}
      />
      <Popover id="popover-tema" open={abierto} onClose={() => setAbierto(false)} anchorRef={ancla} aria-label="Apariencia" width={260}>
        <fieldset className={styles.temaOpciones}>
          <legend>
            <Text variant="title-small" as="span">
              Apariencia
            </Text>
          </legend>
          {OPCIONES.map((o) => (
            <Radio key={o.valor} name="tema" label={o.etiqueta} checked={mode === o.valor} onChange={() => setMode(o.valor)} />
          ))}
          <Text variant="body-small" color="on-surface-variant">
            PDF, Excel e impresión siempre usan el tema claro.
          </Text>
        </fieldset>
      </Popover>
    </div>
  )
}
