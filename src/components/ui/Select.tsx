import { useId, type SelectHTMLAttributes } from 'react'
import { Icon, cx } from '@ds/index'
import tf from '@ds/components/TextField/TextField.module.css'
import ds from '@ds/components/Select/Select.module.css'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  /** Ancho completo del contenedor. */
  fullWidth?: boolean
}

/**
 * Select del design system (anatomía de TextField outlined con label flotante) que acepta
 * `<option>` como hijos, para catálogos que ya se construyen en la página.
 */
export function Select({ label, fullWidth, className, children, id, ...props }: SelectProps) {
  const autoId = useId()
  const selectId = id ?? autoId
  return (
    <div className={cx(tf.field, tf.outlined, tf.forceFloat, fullWidth && tf.fullWidth, className)}>
      <div className={tf.container}>
        <div className={tf.inputWrap}>
          <select id={selectId} className={cx(tf.input, ds.select)} {...props}>
            {children}
          </select>
          <label htmlFor={selectId} className={tf.label}>
            {label}
          </label>
        </div>
        <div className={tf.trailing}>
          <Icon name="arrow_drop_down" />
        </div>
        <fieldset aria-hidden="true" className={tf.outline}>
          <legend className={tf.legend}>
            <span>{label}</span>
          </legend>
        </fieldset>
      </div>
    </div>
  )
}
