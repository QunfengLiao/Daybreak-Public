import { useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Timer, Undo2, X } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { ClosePage, SelectField } from '../../../controls/src/components/ui/layers'
import { localDate } from '../plans/calendar'
import { CategoryPicker } from './CategoryPicker'
import { Distribution, MonthPlot, WeekPlot } from './FocusCharts'
import { GoalRows, WeeklyGoals } from './WeeklyGoals'
import { goalsFor, movePeriod, periodDays, summarize, unassigned,
  type FocusDay, type Period } from './statistics'
import { displayTime, duration, type Session } from './timer'
import { useCategoryChange, type useFocus } from './useFocus'
import type { HistoryRequest } from './FocusStats'

type Clock = ReturnType<typeof useFocus>
type View = Period | 'all'
const all = '全部日期'
const views = { day: '按日', week: '按周', month: '按月' } as const
const units = { day: '天', week: '周', month: '月' }
const time = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
const showDay = (key: string, today: string) => {
  const [year, month, day] = key.split('-')
  return (year === today.slice(0, 4) ? '' : year + '年') + Number(month) + '月' + Number(day) + '日'
}
const rangeName = (days: string[], today: string) => {
  const start = days[0]
  const end = days[days.length - 1]
  if (days.length !== 7) return localDate(start).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })
  const sameMonth = start.slice(0, 7) === end.slice(0, 7)
  const crossYear = start.slice(0, 4) !== end.slice(0, 4)
  const lastDay = sameMonth ? Number(end.slice(8)) + '日' : showDay(end, crossYear ? today : end)
  return showDay(start, today) + ' – ' + lastDay
}

function Details({ clock, groups, category, allDates, onDay, onChange }: {
  clock: Clock; groups: FocusDay[]; category: string; allDates: boolean
  onDay: (day: string) => void; onChange: (record: Session, name?: string) => Promise<boolean>
}) {
  const [limit, setLimit] = useState(30)
  let shown = 0
  return (
    <>
      {groups.slice(0, limit).map(group => {
        const items = category ? group.items.filter(item => (item.category ?? unassigned) === category) : group.items
        const visible = items.slice(0, Math.max(0, limit - shown))
        shown += items.length
        if (!items.length) return <p className="stats-muted" key={group.day}>这天还没有该分类的专注。</p>
        if (!visible.length) return null
        return (
          <section className="session-list" key={group.day}>
            <h3 className="stats-heading">
              {allDates ? <button type="button" onClick={() => onDay(group.day)}>
                {localDate(group.day).toLocaleDateString('zh-CN', { dateStyle: 'long' })} <ChevronRight />
              </button> : '专注明细'}
              <span>{items.length} 次</span>
              <small>{allDates ? duration(group.ms) : '按结束时间倒序'}</small>
            </h3>
            {visible.map((item, i) => (
              <div key={item.endedAt + '-' + i} className="record-row">
                <time dateTime={new Date(item.endedAt).toISOString()}>{time.format(item.endedAt)}</time>
                <span className="session-name">{item.label}</span>
                <CategoryPicker clock={clock} label={'修改分类 · ' + item.label} value={item.category}
                  placeholder={unassigned} onChange={name => onChange(item, name)} />
                <b>{duration(item.elapsedMs).trim()}</b>
              </div>
            ))}
          </section>
        )
      })}
      {(shown > limit || groups.length > limit) &&
        <Button variant="ghost" className="more-records" onClick={() => setLimit(limit + 30)}>更多记录</Button>}
    </>
  )
}

export default function StatisticsPage({ clock, today, first, index, initial }: {
  clock: Clock; today: string; first: string
  index: Map<string, FocusDay>; initial: HistoryRequest
}) {
  const [view, setView] = useState<View>(initial.period)
  const [anchor, setAnchor] = useState(initial.day)
  const [selected, setSelected] = useState('')
  const [goalsOpen, setGoalsOpen] = useState(false)
  const [change, setChange] = useState<{ item: Session; before?: string }>()
  const [failed, setFailed] = useState(false)
  useCategoryChange(clock.categoryEdit, ({ from, to }) => {
    setSelected(value => value === from ? to ?? '' : value)
    setChange(undefined)
    setFailed(false)
  })
  const scroll = useRef<HTMLDivElement>(null)
  const byDay = view === 'day' || view === 'all'
  const period = view === 'all' ? 'day' : view
  const known = useMemo(() => [...index.keys()], [index])
  const origin = known.length && known[known.length - 1] < first ? known[known.length - 1] : first
  const bounded = (day: string) => day < origin ? origin : day > today ? today : day
  const date = bounded(anchor)
  const days = useMemo(() => periodDays(date, period), [date, period])
  const available = useMemo(() => days.filter(day => day >= origin && day <= today), [days, origin, today])
  const current = days.includes(today)
  const label = current ? { day: '今日专注', week: '本周专注', month: '本月专注' }[period]
    : { day: '当日专注', week: '当周专注', month: '当月专注' }[period]
  const groups = view === 'all' ? [...index.values()] : available.flatMap(d => index.get(d) ?? [])
  const summary = useMemo(() => summarize(index, available), [index, available])
  const goals = goalsFor(clock.data.goals, date)
  const inks = clock.data
  const plot = days.map(day => {
    const group = index.get(day)
    return { day, totals: group?.totals, available: available.includes(day),
      ms: (selected ? group?.totals.get(selected) : group?.ms) ?? 0 }
  })
  function navigate(next: View, day: string, keepFilter = false) {
    setView(next)
    setAnchor(bounded(day))
    if (!keepFilter) setSelected('')
    scroll.current?.scrollTo(0, 0)
  }
  function move(direction: -1 | 1) {
    navigate(period, movePeriod(date, period, direction))
  }
  const openDay = (day: string) => navigate('day', day, true)
  async function reclassify(item: Session, name?: string) {
    const updated = await clock.reclassify(item, name)
    if (!updated) return false
    setFailed(false)
    setChange({ item: updated, before: item.category })
    if (selected && (index.get(date)?.items.filter(r => (r.category ?? unassigned) === selected).length ?? 0) <= 1) setSelected('')
    return true
  }
  async function undo() {
    if (!change) return
    if (!await clock.reclassify(change.item, change.before)) return setFailed(true)
    setChange(undefined)
    setFailed(false)
    setSelected('')
  }
  const dates = useMemo(() => {
    const allKeys = new Set([today, ...known, date])
    return new Map([...allKeys].sort().reverse().map(d => [showDay(d, today) + (d === today ? ' · 今天' : ''), d]))
  }, [today, known, date])
  return (
    <>
      <WeeklyGoals clock={clock} today={today} index={index} open={goalsOpen} onOpenChange={setGoalsOpen} />
      <div className="stats-tools">
        <div className="stats-navigation">
          {view !== 'all' && <Button variant="ghost" aria-label={'上一' + units[period]}
            disabled={days[0] <= origin} onClick={() => move(-1)}><ChevronLeft /></Button>}
          {byDay ? (
            <SelectField label="按日期查看专注" className="stats-date"
              value={view === 'all' ? all : showDay(date, today) + (date === today ? ' · 今天' : '')}
              options={[all, ...dates.keys()]} onChange={value => navigate(value === all ? 'all' : 'day', dates.get(value) ?? date)} />
          ) : <strong>{rangeName(days, today)}</strong>}
          {view !== 'all' && <Button variant="ghost" aria-label={'下一' + units[period]}
            disabled={current} onClick={() => move(1)}><ChevronRight /></Button>}
          {!current && view !== 'all' && <Button variant="ghost" className="stats-reset"
            onClick={() => navigate(period, today)}>{{ day: '今天', week: '本周', month: '本月' }[period]}</Button>}
        </div>
        <div className="segments" role="group" aria-label="统计范围">
          {(Object.keys(views) as Period[]).map(key => (
            <button key={key} type="button" className="segment" data-state={key === view ? 'on' : 'off'}
              aria-pressed={key === view} onClick={() => navigate(key, date)}>
              {key === view && <span className="selection" aria-hidden />}{views[key]}
            </button>
          ))}
        </div>
      </div>
      <div className="stats-scroll" ref={scroll} tabIndex={0}>
        <div className="stats-content" key={view + date}>
          {view !== 'all' && (summary.ms > 0 ? (
            <Distribution {...{ summary, period, selected, label, inks }}
              onSelect={name => setSelected(name === selected ? '' : name)} />
          ) : (
            <div className="stats-empty">
              <div><span>{label}</span><strong>0</strong><span>分钟</span></div>
              <p>{{ day: '这天', week: '这周', month: '这个月' }[period]}还没有专注记录。</p>
              <span>{clock.active ? '本次专注结束后，会自动记在这里。' : '完成一次专注，就能看到时间分配。'}</span>
            </div>
          ))}
          {selected && <div className="stats-filter">
            <span>只看「{selected}」</span>
            <Button variant="ghost" onClick={() => setSelected('')}>查看全部<X /></Button>
          </div>}
          {byDay ? (
            <Details groups={groups} category={selected} allDates={view === 'all'} onDay={openDay}
              clock={clock} onChange={reclassify} />
          ) : (
            <>
              {summary.ms > 0 && (
                <section className="daily-plot">
                  <h3 className="stats-heading">{view === 'week' ? '每日专注' : '月度趋势'}
                    <span>分钟</span><small>{view === 'week' ? '点一天看明细' : '选择日期查看时长'}</small>
                  </h3>
                  {view === 'week' ? <WeekPlot days={plot} {...{ today, openDay, summary, selected, inks }} />
                    : <MonthPlot key={selected} days={plot} {...{ today, openDay, selected, inks }} />}
                </section>
              )}
              {view === 'week' && (goals.length > 0 || current) && (
                <section className="week-targets">
                  <h3 className="stats-heading">{current ? '本周目标' : '当周目标'}
                    {current && <button onClick={() => setGoalsOpen(true)}>{goals.length ? '管理目标' : '设置目标'} <ChevronRight /></button>}
                  </h3>
                  <GoalRows {...{ goals, summary, inks }} />
                </section>
              )}
            </>
          )}
          {view === 'all' && !groups.length && <p className="stats-muted">没有已结束的专注。</p>}
        </div>
      </div>
      <div className="stats-foot">
        {change ? <div className="stats-change" role="status">
          <span>{failed ? '未能撤销，请重新修改分类。' : '已改为「' + (change.item.category ?? unassigned) + '」'}</span>
          {!failed && <Button variant="ghost" disabled={clock.busy} onClick={() => void undo()}><Undo2 />撤销</Button>}
          <Button variant="ghost" aria-label="收起修改提示" onClick={() => setChange(undefined)}><X /></Button>
        </div> : <span>按结束日统计，暂停时间已扣除</span>}
        {clock.active && (
          <ClosePage asChild><Button variant="ghost" className="history-back">
            <Timer />返回专注　{displayTime(clock.left)}
          </Button></ClosePage>
        )}
      </div>
    </>
  )
}
