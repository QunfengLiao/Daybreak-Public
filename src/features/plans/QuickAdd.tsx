import { useState } from 'react'
import { CornerDownLeft, Feather, X } from 'lucide-react'
import { Button, Input, Textarea } from '../../../controls/src/components/ui/fields'
import { submitCapture } from '../../platform/capture'
import { dayKey } from './calendar'
import { textProblem } from './model'
import './quick-add.css'

export default function QuickAdd() {
  const [id] = useState(() => crypto.randomUUID())
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [discard, setDiscard] = useState(false)
  function close() {
    if (busy) return
    if (!discard && (title.trim() || note.trim())) setDiscard(true)
    else void submitCapture(null)
  }
  async function finish() {
    if (busy || discard) return
    const text = { title: title.trim(), note: note.trim() }
    const problem = textProblem(text)
    if (problem) {
      setMessage(problem)
      return
    }
    setBusy(true)
    try {
      await submitCapture({ day: dayKey(new Date()), id, text })
    } catch {
      setBusy(false)
      setMessage('没有记下，请检查本机存储空间。')
    }
  }
  return (
    <main className="quick-add" aria-label="快速记录" onKeyDown={(e) => {
      if (e.nativeEvent.isComposing || e.keyCode === 229 || e.repeat) return
      if (e.key === 'Escape') {
        e.preventDefault()
        if (discard) setDiscard(false)
        else close()
      }
      if (e.key === 'Enter' && ((e.target as HTMLElement).tagName === 'INPUT' || e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        void finish()
      }
    }}>
      <header data-tauri-drag-region>
        <Feather /><h1 data-tauri-drag-region>随手记一件</h1>
        <Button variant="ghost" aria-label="关闭快速记录" disabled={busy} onClick={close}><X /></Button>
      </header>
      <Input
        autoFocus value={title} disabled={busy} aria-label="快速计划名称" placeholder="今天还想做什么？"
        onChange={(e) => { setTitle(e.target.value); setDiscard(false); setMessage('') }}
      />
      <Textarea
        rows={2} value={note} disabled={busy} aria-label="快速便签" placeholder="加一句细节…"
        onChange={(e) => { setNote(e.target.value); setDiscard(false); setMessage('') }}
      />
      <footer>
        {discard ? (
          <>
            <span>放弃这次输入？</span>
            <Button variant="ghost" autoFocus onClick={() => setDiscard(false)}>继续写</Button>
            <Button onClick={close}>放弃</Button>
          </>
        ) : (
          <>
            {message ? <span role="alert">{message}</span> : <span>记录到今日计划</span>}
            <Button variant="primary" disabled={busy || !title.trim()} onClick={() => void finish()}>
              记下 <CornerDownLeft />
            </Button>
          </>
        )}
      </footer>
    </main>
  )
}
