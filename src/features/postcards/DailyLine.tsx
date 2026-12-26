import { toast } from 'sonner'
import { dailyLine } from './almanac'

export default function DailyLine({ day, preview }: { day: string; preview: boolean }) {
  const line = dailyLine(day)
  const pause = line.indexOf('，') + 1
  async function copy() {
    try {
      await navigator.clipboard.writeText(line)
      toast.success('已复制这句话')
    } catch {
      toast.error('复制失败，请重试')
    }
  }

  return <button type="button" className="daily-line" disabled={preview}
    title="复制每日一句" aria-label={'复制每日一句，' + line} onClick={copy}>
    {pause > 0 && <span>{line.slice(0, pause)}</span>}
    <span>{line.slice(pause)}</span>
  </button>
}
