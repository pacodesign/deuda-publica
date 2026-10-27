import type { SelectHTMLAttributes } from 'react'
import { IconChevronDown } from '@/components/icons'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
}

export function Select({ label, className = '', children, ...props }: SelectProps) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      {label && <span className="font-medium text-on-surface-variant">{label}</span>}
      <span className="relative">
        <select
          {...props}
          className={`w-full appearance-none rounded-md border border-outline-variant bg-tile px-3 py-2 pr-8 text-sm text-on-surface outline-none focus:border-primary focus:ring-1 focus:ring-primary ${className}`}
        >
          {children}
        </select>
        <IconChevronDown width={14} height={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant" />
      </span>
    </label>
  )
}
