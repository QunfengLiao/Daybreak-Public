import { useEffect, useMemo, useState } from 'react'
import { ChartPie, ChevronRight } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { PaperPage } from '../../../controls/src/components/ui/layers'
import { indexSessions, weeklyHint } from './statistics'
import { duration } from './timer'
import type { useFocus } from './useFocus'
import StatisticsPage from './StatisticsPage'
import './statistics.css'

type Clock = ReturnType<typeof useFocus>
export interface HistoryRequest { day: string; period: 'day' | 'week' }
interface Props {
  clock: Clock
  today: string
  first: string
  category?: string
  history?: HistoryRequest
  onVisited: () => void
}

export default function FocusStats({ clock, today, first, category, history, onVisited }: Props) {
  const [open, setOpen] = useState(false)
  const [initial, setInitial] = useState<HistoryRequest>({ day: today, period: 'day' })
  const index = useMemo(() => indexSessions(clock.data.records), [clock.data.records])
  const hint = useMemo(() => weeklyHint(index, clock.data.goals, today, category),
    [index, clock.data.goals, today, category])
  useEffect(() => {
    if (history) {
      setInitial(history)
      setOpen(true)
      onVisited()
    }
  }, [history, onVisited])
  return (
    <div className="focus-ledger">
      <p>{clock.active ? '今日已记录' : '今日专注'} <strong>{duration(index.get(today)?.ms ?? 0)}</strong></p>
      <PaperPage title="专注记录" description="按结束日期回顾时间分配，查看每周目标或调整分类。"
        closeLabel="关闭专注记录" contentClassName="focus-records"
        open={open} onOpenChange={next => {
          if (next) setInitial({ day: today, period: 'day' })
          setOpen(next)
        }}
        trigger={<Button variant="ghost" aria-label="专注记录" title="查看日、周、月统计和每周目标">
          <ChartPie />专注记录<ChevronRight />
        </Button>}>
        <StatisticsPage {...{ clock, first, today, index, initial }} />
      </PaperPage>
      {hint && (
        <button className="goal-glance" type="button" title="查看本周专注和目标"
          onClick={() => {
            setInitial({ day: today, period: 'week' })
            setOpen(true)
          }}>
          <span>{hint.kind === 'count' ? '本周目标' : hint.category ? '本周 · ' + hint.category : '本周总目标'}</span>
          <span className="target-track" aria-hidden><i style={{ width: hint.percent + '%' }} /></span>
          <span>{hint.kind === 'count' ? '已达成 ' + hint.done + ' / ' + hint.count + ' 项'
            : hint.reached ? '已达成' : '还差 ' + duration(Math.ceil(hint.left / 1000) * 1000).trim()}</span>
          <ChevronRight />
        </button>
      )}
    </div>
  )
}
