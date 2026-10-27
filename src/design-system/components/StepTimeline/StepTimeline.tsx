import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './StepTimeline.module.css';

export type StepStatus = 'completa' | 'actual' | 'pendiente';

export interface StepTimelineItem {
  id: string;
  label: ReactNode;
  status: StepStatus;
  /** Texto bajo el estado (opcional), p. ej. qué sigue en la etapa actual. */
  description?: ReactNode;
}

const statusText: Record<StepStatus, string> = { completa: 'Completada', actual: 'En curso', pendiente: 'Pendiente' };
const statusIcon: Record<StepStatus, string> = { completa: 'check', actual: 'more_horiz', pendiente: '' };

/**
 * Avance de un proceso por etapas como línea de tiempo vertical (no es una lista de opciones).
 * El estado se comunica con icono, texto y `aria-current="step"`, no solo con color.
 */
export function StepTimeline({ items, 'aria-label': label, className }: { items: StepTimelineItem[]; 'aria-label': string; className?: string }) {
  return (
    <ol className={cx(styles.timeline, className)} aria-label={label}>
      {items.map((it) => (
        <li key={it.id} className={cx(styles.item, styles[it.status])} aria-current={it.status === 'actual' ? 'step' : undefined}>
          <span className={styles.marker} aria-hidden="true">
            {statusIcon[it.status] && <Icon name={statusIcon[it.status]} size={18} />}
          </span>
          <span className={styles.body}>
            <span className={styles.label}>{it.label}</span>
            <span className={styles.status}>{statusText[it.status]}</span>
            {it.description && <span className={styles.description}>{it.description}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
