import { Button } from '../../../controls/src/components/ui/fields'
import type { Entry, Goal, Opening } from './model'

type RecordValue = Goal | Entry | Opening | null | undefined

// The notebook revision protects the first submission. A refresh during editing
// may advance it, but it is not consent to replace someone else's new content.
export function changed(before: RecordValue, after: RecordValue) {
  if (before === after) return false
  if (!before || !after) return true
  return Object.keys({ ...before, ...after }).some(key =>
    Reflect.get(before, key) !== Reflect.get(after, key))
}

export function EditConflict({ current, reload, keep, label }: {
  current: RecordValue; reload: () => void; keep: () => void; label: string
}) {
  return <div className="confirm-goal">
    <p role="alert">{current ? '其他窗口已修改这条记录。你的输入仍保留在下方。' : '原记录已移走或删除。你的输入仍保留在下方。'}</p>
    {current && <p>最新内容 · {'title' in current ? current.title : current.motto || '年度照片已更换'}</p>}
    <div className="planner-actions">
      {current && <Button variant="ghost" onClick={reload}>载入最新内容</Button>}
      <Button variant="secondary" onClick={keep}>{label}</Button>
    </div>
  </div>
}
