import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { Dialog, Popover, Select } from 'radix-ui'
import { Check, ChevronDown, ChevronUp, X, CircleCheck, Info } from 'lucide-react'
import { Toaster as Sonner } from 'sonner'
import { Button } from './fields'
import { cn } from '../../lib/utils'

export function SelectField({ label, icon, options, value, onChange, disabled, className }: {
  label: string
  icon?: ReactNode
  options: readonly string[]
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  className?: string
}) {
  return <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
    <Select.Trigger aria-label={label} data-slot="select-trigger" className={cn('key picker', className)}>
      {icon}<Select.Value /><Select.Icon asChild><ChevronDown className="chevron" /></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Content className="panel menu" data-slot="select-content" position="popper"
        align="end" sideOffset={6} collisionPadding={12}>
        <Select.ScrollUpButton className="scroll-button"><ChevronUp /></Select.ScrollUpButton>
        <Select.Viewport>
          {options.map(o => <Select.Item key={o} value={o} className="menu-item">
            <Select.ItemText>{o}</Select.ItemText>
            <Select.ItemIndicator><Check /></Select.ItemIndicator>
          </Select.Item>)}
        </Select.Viewport>
        <Select.ScrollDownButton className="scroll-button"><ChevronDown /></Select.ScrollDownButton>
      </Select.Content>
    </Select.Portal>
  </Select.Root>
}

export function PaperPopover({ label, trigger, children }: {
  label: string; trigger: ReactElement; children: ReactNode
}) {
  return <Popover.Root>
    <Popover.Trigger asChild>{trigger}</Popover.Trigger>
    <Popover.Portal>
      <Popover.Content data-slot="popover-content" className="panel popover" aria-label={label}
        sideOffset={7} collisionPadding={12} align="end">
        {children}
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>
}

export const ClosePopover = Popover.Close
export const ClosePage = Dialog.Close

// Sheet and Dialog share Radix's modal focus scope and restore the original trigger.
export function PaperPage({ title, description, trigger, sheet = false, closeLabel = '关闭', contentClassName, children, ...props }: {
  title: string; description: string; trigger: ReactElement; sheet?: boolean; closeLabel?: string; contentClassName?: string; children: ReactNode
} & Pick<ComponentProps<typeof Dialog.Root>, 'onOpenChange' | 'open'>) {
  return <Dialog.Root {...props}>
    <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="scrim" />
      <Dialog.Content data-slot={sheet ? 'sheet' : 'dialog'} className={cn('panel insert', sheet ? 'sheet' : 'slip', contentClassName)}>
        <div className="insert-heading flex justify-between items-center gap-4">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close asChild>
            <Button variant="ghost" className="close" aria-label={closeLabel}><X /></Button>
          </Dialog.Close>
        </div>
        <Dialog.Description>{description}</Dialog.Description>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}

export function Toaster({ dark }: { dark: boolean }) {
  return <Sonner theme={dark ? 'dark' : 'light'} position="bottom-center" offset={{ bottom: 'max(76px, env(safe-area-inset-bottom))' }} mobileOffset={{ bottom: 'calc(76px + env(safe-area-inset-bottom))' }} visibleToasts={1}
    icons={{ success: <CircleCheck />, info: <Info /> }} duration={2900}
    toastOptions={{ unstyled: true, classNames: { toast: 'paper-toast', actionButton: 'undo' } }} />
}
