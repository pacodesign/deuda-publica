import { useId, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import { Checkbox } from '../Checkbox/Checkbox';
import { Button } from '../Button/Button';
import { Popover } from '../Popover/Popover';
// Mismo disparador que TextField outlined / Select (label siempre flotante).
import tf from '../TextField/TextField.module.css';
import styles from './MultiSelect.module.css';

export interface MultiSelectOption {
  value: string;
  label: string;
  /** Deshabilitada con su motivo visible (p. ej. "no medida"). */
  disabledReason?: string;
}

export interface MultiSelectProps {
  label: string;
  options: MultiSelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  /** Máximo de opciones seleccionables; al llegar, las demás se deshabilitan. */
  max?: number;
  /** Texto de apoyo bajo el campo. */
  supportingText?: ReactNode;
  /** Acción opcional al pie de la lista (p. ej. restablecer la selección inicial). */
  onReset?: () => void;
  resetLabel?: string;
  fullWidth?: boolean;
  className?: string;
}

/**
 * Selección múltiple en un desplegable (patrón disclosure + grupo de casillas): el disparador tiene la anatomía
 * de TextField outlined y resume la selección; la lista usa Checkbox nativos (Tab / Espacio) dentro de un
 * Popover que cierra con Esc o clic fuera. El límite (`max`) se anuncia y se aplica deshabilitando el resto.
 */
export function MultiSelect({ label, options, value, onChange, max, supportingText, onReset, resetLabel = 'Restablecer', fullWidth, className }: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const id = useId();
  const labelId = `${id}-label`;
  const listId = `${id}-lista`;
  const helperId = `${id}-ayuda`;
  const lleno = max !== undefined && value.length >= max;

  const etiquetas = options.filter((o) => value.includes(o.value)).map((o) => o.label);
  const resumen = etiquetas.length === 0 ? 'Ninguna seleccionada' : etiquetas.length <= 3 ? etiquetas.join(', ') : `${etiquetas.length} seleccionadas`;

  const alternar = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : lleno ? value : [...value, v]);

  return (
    <div className={cx(tf.field, tf.outlined, tf.forceFloat, styles.field, fullWidth && tf.fullWidth, className)}>
      <div className="ds-popover-anchor">
        <div className={cx(tf.container, styles.container)}>
          <div className={tf.inputWrap}>
            <button
              ref={anchor}
              type="button"
              className={cx(tf.input, styles.trigger)}
              aria-haspopup="true"
              aria-expanded={open}
              aria-controls={listId}
              aria-labelledby={`${labelId} ${id}-resumen`}
              aria-describedby={supportingText ? helperId : undefined}
              onClick={() => setOpen((v) => !v)}
            >
              <span id={`${id}-resumen`} className={styles.resumen}>{resumen}</span>
            </button>
            <span id={labelId} className={tf.label}>{label}</span>
          </div>
          <div className={tf.trailing} aria-hidden="true">
            <Icon name={open ? 'arrow_drop_up' : 'arrow_drop_down'} />
          </div>
          <fieldset aria-hidden="true" className={tf.outline}>
            <legend className={tf.legend}><span>{label}</span></legend>
          </fieldset>
        </div>
        <Popover id={listId} open={open} onClose={() => setOpen(false)} anchorRef={anchor} align="start" width={320} aria-label={label}>
          <fieldset className={styles.lista}>
            <legend className={styles.encabezado}>
              {label}
              {max !== undefined && <span className={styles.conteo}> · {value.length} de {max}</span>}
            </legend>
            {options.map((o) => {
              const seleccionada = value.includes(o.value);
              const deshabilitada = Boolean(o.disabledReason) || (!seleccionada && lleno);
              return (
                <Checkbox
                  key={o.value}
                  className={styles.opcion}
                  checked={seleccionada}
                  disabled={deshabilitada}
                  onChange={() => alternar(o.value)}
                  label={
                    <span className={styles.etiqueta}>
                      {o.label}
                      {o.disabledReason && <span className={styles.motivo}> · {o.disabledReason}</span>}
                    </span>
                  }
                />
              );
            })}
          </fieldset>
          <div className={styles.pie}>
            {lleno && <span className={styles.aviso}>Máximo {max}: quita una para elegir otra.</span>}
            <span className={styles.acciones}>
              {onReset && (
                <Button variant="text" size="small" onClick={onReset}>
                  {resetLabel}
                </Button>
              )}
              <Button variant="tonal" size="small" onClick={() => { setOpen(false); anchor.current?.focus(); }}>
                Listo
              </Button>
            </span>
          </div>
        </Popover>
      </div>
      {supportingText && <div id={helperId} className={tf.supporting}><span>{supportingText}</span></div>}
    </div>
  );
}
