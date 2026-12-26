import type { ReactElement, ReactNode } from 'react'
import { Dialog } from 'radix-ui'
import { X } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import './react-notebook.css'

type Props = {
  trigger: ReactElement
  title: string
  closeLabel: string
  className: string
  children: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  pending?: boolean
  preview?: boolean
  onEndPreview?: () => void
  leading?: ReactNode
}

export function FolioDialog({
  trigger,
  title,
  closeLabel,
  className,
  children,
  open,
  onOpenChange,
  pending,
  preview,
  onEndPreview,
  leading,
}: Props) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        if (!pending) onOpenChange(v)
      }}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="scrim" style={preview ? { background: 'transparent' } : undefined} />
        <Dialog.Content
          aria-describedby={undefined}
          className={'panel insert slip folio-dialog ' + className + (preview ? ' preview' : '')}
          onEscapeKeyDown={(event) => {
            if (preview) {
              event.preventDefault()
              onEndPreview?.()
            }
          }}
        >
          <div className="insert-heading folio-row">
            {leading}
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" className="close" aria-label={closeLabel} disabled={pending}>
                <X />
              </Button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
