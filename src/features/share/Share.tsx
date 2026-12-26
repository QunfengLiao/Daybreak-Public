import { lazy, Suspense, useState } from 'react'
import { Share2 } from 'lucide-react'
import { PaperPage } from '../../../controls/src/components/ui/layers'
import type { Subject } from './model'
import './share.css'

const Studio = lazy(() => import('./Studio'))

type Props = { subject: Subject; disabled?: boolean; label?: string }

export default function Share({ subject, disabled, label }: Props) {
  const [snapshot, setSnapshot] = useState<Subject>()
  const [busy, setBusy] = useState(false)
  const name =
    subject.kind === 'plans' ? '分享计划' : subject.kind === 'journal' ? '分享手记' : '分享' + subject.event.title
  return (
    <PaperPage
      title="分享日签"
      closeLabel="关闭日签"
      open={!!snapshot}
      description="在本机排版，保存或复制后由你分享。"
      onOpenChange={(open) => {
        if (!busy) setSnapshot(open ? subject : undefined)
      }}
      contentClassName="share-dialog"
      trigger={
        <button type="button" className="share-trigger" title={name} aria-label={name} disabled={disabled}>
          <Share2 />
          {label && <span>{label}</span>}
        </button>
      }
    >
      {snapshot && (
        <Suspense fallback={<div role="status">正在准备日签…</div>}>
          <Studio subject={snapshot} busy={busy} setBusy={setBusy} />
        </Suspense>
      )}
    </PaperPage>
  )
}
