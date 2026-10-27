import { useId, type CSSProperties, type ReactNode, type Ref } from 'react';
import { cx } from '../../utils/cx';
import styles from './Hero.module.css';

export interface HeroImage {
  /** Respaldo (JPG). */
  src: string;
  /** srcset en WebP (opcional). */
  webpSrcSet?: string;
  sizes?: string;
  /** Vacío = imagen decorativa (el título ya comunica el contenido). */
  alt?: string;
  /** Encuadre (object-position), p. ej. "60% 55%". */
  focus?: string;
}

export interface HeroProps {
  image: HeroImage;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Contenido extra bajo el subtítulo (acciones). */
  children?: ReactNode;
  /** Alto mínimo. Default 80 % del alto visible de la pantalla. */
  height?: string;
  /** Crédito de la imagen (p. ej. enlace a la fuente). */
  credit?: ReactNode;
  headingLevel?: 1 | 2;
  /**
   * A sangre: llega a los bordes superior y laterales de la pantalla (solo esquinas inferiores
   * redondeadas) y deja espacio para una TopAppBar `overlay` encima. El layout debe permitirlo.
   */
  bleed?: boolean;
  ref?: Ref<HTMLElement>;
  className?: string;
}

/**
 * Encabezado con imagen de fondo. El texto va sobre un velo (scrim) en degradado para
 * garantizar contraste AA sin depender de la fotografía. Contenedor redondeado (lenguaje bento).
 */
export function Hero({ image, title, subtitle, children, height = '80svh', credit, headingLevel = 1, bleed = false, ref, className }: HeroProps) {
  const H = `h${headingLevel}` as const;
  const titleId = useId();
  return (
    <section ref={ref} className={cx(styles.hero, bleed && styles.bleed, className)} aria-labelledby={titleId} style={{ '--_height': height } as CSSProperties}>
      <picture className={styles.media}>
        {image.webpSrcSet && <source type="image/webp" srcSet={image.webpSrcSet} sizes={image.sizes} />}
        <img src={image.src} alt={image.alt ?? ''} className={styles.img} style={{ objectPosition: image.focus }} fetchPriority="high" decoding="async" />
      </picture>
      <div className={styles.scrim} aria-hidden="true" />
      <div className={styles.content}>
        <H id={titleId} className={styles.title}>{title}</H>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {children && <div className={styles.actions}>{children}</div>}
      </div>
      {credit && <p className={styles.credit}>{credit}</p>}
    </section>
  );
}
