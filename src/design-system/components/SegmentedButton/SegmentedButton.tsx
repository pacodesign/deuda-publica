import { useRef, type KeyboardEvent } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './SegmentedButton.module.css';

export interface SegmentOption<V extends string = string> {
  value: V;
  label: string;
  icon?: string;
  disabled?: boolean;
}

export interface SegmentedButtonProps<V extends string = string> {
  options: SegmentOption<V>[];
  value: V;
  onChange: (value: V) => void;
  /** Nombre accesible del grupo (o usar `aria-labelledby`). */
  'aria-label'?: string;
  'aria-labelledby'?: string;
  size?: 'small' | 'medium';
  className?: string;
}

/**
 * Segmented button M3 (selección única): 2–5 opciones hermanas, p. ej. tipo de periodo o vista gráfica/tabla.
 * Patrón radiogroup: Tab entra al seleccionado y las flechas cambian de opción. El seleccionado
 * lleva check y primary-container (regla de neutralidad, §9).
 */
export function SegmentedButton<V extends string = string>({ options, value, onChange, size = 'medium', className, ...aria }: SegmentedButtonProps<V>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = options.filter((o) => !o.disabled);

  const onKey = (e: KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (!(e.key in keys) && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const i = enabled.findIndex((o) => o.value === value);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? enabled.length - 1 : (i + keys[e.key] + enabled.length) % enabled.length;
    const opt = enabled[next];
    onChange(opt.value);
    refs.current[options.indexOf(opt)]?.focus();
  };

  return (
    <div role="radiogroup" {...aria} className={cx(styles.group, styles[size], className)} onKeyDown={onKey}>
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={o.disabled}
            className={cx(styles.segment, 'ds-state-layer', selected && styles.selected)}
            onClick={() => onChange(o.value)}
          >
            {selected ? <Icon name="check" size={18} /> : o.icon ? <Icon name={o.icon} size={18} /> : null}
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
