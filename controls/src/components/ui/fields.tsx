import type { ComponentProps, ReactNode } from 'react'
import { useId } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Switch as SwitchPrimitive, ToggleGroup } from 'radix-ui'
import { motion, useReducedMotion } from 'motion/react'
import { cn } from '../../lib/utils'

// The local shadcn variants use the same surface tokens across every paper and portal.
const buttonVariants = cva(
  'key inline-flex items-center justify-center whitespace-nowrap gap-2 select-none',
  {
    variants: {
      variant: {
        primary: 'key-primary',
        secondary: 'key-secondary',
        ghost: 'key-ghost',
        icon: 'key-icon',
      },
    },
    defaultVariants: { variant: 'secondary' },
  },
)

export function Button({ variant, className, type = 'button', ...props }:
  ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return <button type={type} data-slot="button" className={cn(buttonVariants({ variant }), className)} {...props} />
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input data-slot="input" className={cn('field w-full min-w-0', className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea data-slot="textarea" className={cn('field w-full min-w-0', className)} {...props} />
}

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return <SwitchPrimitive.Root data-slot="switch" className={cn('toggle', className)} {...props}>
    <SwitchPrimitive.Thumb data-slot="switch-thumb" />
  </SwitchPrimitive.Root>
}

type Choice<T extends string> = { value: T; label: string; icon?: ReactNode; iconOnly?: boolean }

export function Segmented<T extends string>({ label, value, options, onChange, disabled, className }: {
  label: string
  value: T
  options: readonly Choice<T>[]
  onChange: (v: T) => void
  disabled?: boolean
  className?: string
}) {
  const id = useId()
  const reduced = useReducedMotion()
  return <ToggleGroup.Root aria-label={label} type="single" value={value} disabled={disabled}
    className={cn('segments', className)} data-slot="toggle-group"
    onValueChange={v => { if (v) onChange(v as T) }}>
    {options.map(o => <ToggleGroup.Item key={o.value} value={o.value} aria-label={o.label}
      title={o.iconOnly ? o.label : undefined} className="segment" data-slot="toggle-group-item">
      {o.value === value && <motion.span aria-hidden className="selection"
        layoutId={reduced ? undefined : id} transition={{ type: 'spring', stiffness: 590, damping: 40, mass: 0.72 }} />}
      {o.icon}{!o.iconOnly && o.label}
    </ToggleGroup.Item>)}
  </ToggleGroup.Root>
}
