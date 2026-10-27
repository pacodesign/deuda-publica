import { useEffect, useState, type ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './DocumentViewer.module.css';

export interface DocumentViewerProps {
  /** URL del archivo (PDF o imagen). Sin `src` se muestra `fallback`. */
  src?: string;
  mimeType?: string;
  fileName: string;
  /** Metadatos breves bajo el nombre (tamaño, fecha, estado…). */
  meta?: ReactNode;
  /** Etiquetas junto al nombre (p. ej. "Documento de ejemplo"). */
  badges?: ReactNode;
  /** Contenido cuando no hay archivo o no se puede mostrar. Debe decir qué hacer. */
  fallback?: ReactNode;
  /** Alto del área de visualización. Default 70svh. */
  height?: string;
  className?: string;
}

/**
 * Visor de documentos para revisión: barra con nombre, metadatos y "Abrir en otra pestaña", y área de
 * visualización (PDF en iframe, imágenes con `img`). Si no hay archivo o falla la carga, muestra `fallback`.
 */
export function DocumentViewer({ src, mimeType = '', fileName, meta, badges, fallback, height = '70svh', className }: DocumentViewerProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const isImage = mimeType.startsWith('image/');
  const show = src && !failed;

  return (
    <figure className={cx(styles.viewer, className)}>
      <figcaption className={styles.bar}>
        <Icon name={isImage ? 'image' : 'description'} className={styles.barIcon} />
        <span className={styles.barText}>
          <span className={styles.name}>{fileName}</span>
          {meta && <span className={styles.meta}>{meta}</span>}
        </span>
        {badges && <span className={styles.badges}>{badges}</span>}
        {show && (
          <a href={src} target="_blank" rel="noreferrer" className={cx(styles.open, 'ds-state-layer')}>
            <Icon name="open_in_new" size={18} />
            Abrir en otra pestaña<span className="ds-visually-hidden"> (se abre en una pestaña nueva)</span>
          </a>
        )}
      </figcaption>
      <div className={styles.stage} style={{ height }}>
        {show ? (
          isImage ? (
            <img src={src} alt={`Vista del documento ${fileName}`} className={styles.media} onError={() => setFailed(true)} />
          ) : (
            <iframe src={src} title={`Vista del documento ${fileName}`} className={styles.media} onError={() => setFailed(true)} />
          )
        ) : (
          <div className={styles.fallback}>{fallback}</div>
        )}
      </div>
    </figure>
  );
}
