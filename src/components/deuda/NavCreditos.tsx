import { Link, useNavigate } from 'react-router-dom'
import { Select } from '@/components/ui/Select'
import { LogoBanco } from '@/components/ui/LogoBanco'
import { CREDITOS, estatusCreditoEnCorte, saldoCreditoEnCorte } from '@/data'
import { conPeriodo } from '@/navegacion/enlaces'
import { formatMillones } from '@/utils/format'
import type { CategoriaAcreedor } from '@/types'
import styles from './NavCreditos.module.css'

const CATEGORIAS: CategoriaAcreedor[] = ['Banca comercial', 'Banca de desarrollo']

/**
 * Navegación entre los créditos registrados en el detalle de un crédito: lista lateral agrupada por tipo
 * de banca (escritorio) y selector compacto (móvil). Conserva el periodo consultado.
 */
export function NavCreditos({ actual, corte, periodo }: { actual: string; corte: string | null | undefined; periodo: string }) {
  const navigate = useNavigate()
  const href = (id: string) => conPeriodo(`/deuda/${encodeURIComponent(id)}`, periodo)
  const filas = CREDITOS.map((c) => ({ c, saldo: corte ? saldoCreditoEnCorte(c, corte) : null, estatus: corte ? estatusCreditoEnCorte(c, corte) : null })).sort(
    (a, b) => (b.saldo ?? 0) - (a.saldo ?? 0) || a.c.nombre.localeCompare(b.c.nombre),
  )
  return (
    <>
      <div className={styles.movil}>
        <Select label="Ir a otro crédito" value={actual} onChange={(e) => navigate(href(e.target.value))}>
          {CATEGORIAS.map((cat) => (
            <optgroup key={cat} label={cat}>
              {filas
                .filter((f) => f.c.categoria === cat)
                .map((f) => (
                  <option key={f.c.id} value={f.c.id}>
                    {f.c.nombre}
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>
      </div>
      <nav aria-label="Créditos registrados" className={styles.lateral}>
        <p className={styles.encabezado}>
          Créditos registrados <span className={styles.cuenta}>{CREDITOS.length}</span>
        </p>
        {CATEGORIAS.map((cat) => (
          <div key={cat} className={styles.grupo}>
            <p className={styles.categoria}>{cat}</p>
            <ul className={styles.lista}>
              {filas
                .filter((f) => f.c.categoria === cat)
                .map((f) => {
                  const activo = f.c.id === actual
                  return (
                    <li key={f.c.id}>
                      <Link to={href(f.c.id)} className={`${styles.item} ${activo ? styles.activo : ''}`} aria-current={activo ? 'page' : undefined}>
                        <LogoBanco acreedor={f.c.acreedor} />
                        <span className={styles.textos}>
                          <span className={styles.nombre}>{f.c.nombre}</span>
                          <span className={styles.detalle}>
                            {f.saldo === null ? f.c.srpu : f.estatus === 'Liquidado' ? 'Liquidado' : `${formatMillones(f.saldo)} al corte`}
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
            </ul>
          </div>
        ))}
      </nav>
    </>
  )
}
