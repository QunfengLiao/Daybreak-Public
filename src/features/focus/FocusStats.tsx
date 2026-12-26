import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { ChartPie, ChevronRight } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { PaperPage } from '../../../controls/src/components/ui/layers'
import { indexSessions } from './statistics'
import { duration } from './timer'
import type { useFocus } from './useFocus'
import './statistics.css'

const StatisticsPage = lazy(() => import('./StatisticsPage'))
type Clock = ReturnType<typeof useFocus>
export interface HistoryRequest { day: string; period: 'day' | 'week' }
interface Props {
  clock: Clock
  today: string
  first: string
  history?: HistoryRequest
  onVisited: () => void
}

export default function FocusStats({ clock, today, first, history, onVisited }: Props) {
  const [open, setOpen] = useState(false)
  const [initial, setInitial] = useState<HistoryRequest>({ day: today, period: 'day' })
  const index = useMemo(() => indexSessions(clock.data.records), [clock.data.records])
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
        <Suspense fallback={<p role="status">正在翻阅记录…</p>}>
          <StatisticsPage {...{ clock, first, today, index, initial }} />
        </Suspense>
      </PaperPage>
    </div>
  )
}
