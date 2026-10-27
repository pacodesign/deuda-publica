import { cx } from '../../utils/cx';
import { useLinkComponent } from '../../utils/LinkProvider';
import { Icon } from '../Icon/Icon';
import styles from './NavigationList.module.css';

export interface NavItem {
  id: string;
  href: string;
  label: string;
  icon: string;
  /** Contador opcional (p. ej. pendientes). */
  badge?: number;
}

export interface NavGroup {
  id: string;
  /** Encabezado del grupo (label-medium). Sin label, el grupo va sin encabezado. */
  label?: string;
  items: NavItem[];
}

export interface NavigationListProps {
  /** Lista plana. Usar `items` o `groups`. */
  items?: NavItem[];
  /** Lista agrupada por tareas: un solo landmark <nav>, cada grupo con encabezado y su propia lista. */
  groups?: NavGroup[];
  activeId?: string;
  'aria-label': string;
  onNavigate?: () => void;
  className?: string;
}

function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  const Link = useLinkComponent(item.href);
  return (
    <Link href={item.href} aria-current={active ? 'page' : undefined} className={cx(styles.item, 'ds-state-layer', active && styles.active)} onClick={onNavigate}>
      <Icon name={item.icon} filled={active} />
      <span className={styles.label}>{item.label}</span>
      {item.badge ? <span className={styles.badge}>{item.badge}<span className="ds-visually-hidden"> pendientes</span></span> : null}
    </Link>
  );
}

/** Lista de navegación (M3 navigation drawer). El ítem activo usa primary-container (regla de neutralidad). */
export function NavigationList({ items, groups, activeId, onNavigate, className, ...aria }: NavigationListProps) {
  const list = (xs: NavItem[], labelledBy?: string) => (
    <ul className={styles.list} aria-labelledby={labelledBy}>
      {xs.map((item) => (
        <li key={item.id}><NavLink item={item} active={item.id === activeId} onNavigate={onNavigate} /></li>
      ))}
    </ul>
  );
  return (
    <nav aria-label={aria['aria-label']} className={className}>
      {groups
        ? groups.map((g) => (
            <div key={g.id} className={styles.group}>
              {g.label && <h2 id={`nav-grupo-${g.id}`} className={styles.groupLabel}>{g.label}</h2>}
              {list(g.items, g.label ? `nav-grupo-${g.id}` : undefined)}
            </div>
          ))
        : list(items ?? [])}
    </nav>
  );
}
