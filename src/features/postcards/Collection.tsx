import { CalendarDays, ChevronRight, Images, RotateCcw } from 'lucide-react'
import { usePostcards } from './Postcards'
import { classic, dailyPhoto, dailyPick, drawings, scheduledId, unique, weekly, type Print } from './gallery'
import { legacyChoice } from './cache'
import { seriesFor } from './groups'
import { shortDate, seriesId, type WeekInfo } from './week'
import { GroupEditor } from './GroupEditor'
import { Categories, Thumb } from './PrintTiles'

type Browse = { weeks: WeekInfo[]; show: string; select: (id: string) => void }
const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

export function WeekLinks({ weeks, show, select }: Browse) {
  return <div className="week-links" role="group" aria-label="每周明信片">
    {weeks.map(week => <button key={week.start} aria-pressed={show === week.start} onClick={() => select(week.start)}
      aria-label={'查看' + week.label + '安排 · ' + week.name}>
      {week.cover ? <img alt="" src={week.cover.src} /> : <Images />}
      <span><small><b>{week.label}</b> {week.range}</small><strong>{week.name}</strong></span>
      <ChevronRight />
    </button>)}
  </div>
}

function WeekPreview({ week, day, choose }: { week: WeekInfo; day: string; choose: (p: Print) => void }) {
  const shelf = usePostcards()
  const automatic = !week.once && week.id.startsWith('series-')
  const manualDay = shelf.state.choices[day] ?? legacyChoice(day)
  return <>
    <div className="collection-line">
      <strong>{week.label} · {week.name}</strong>
      {week.once && week.editable && <button disabled={!shelf.ready} onClick={() => shelf.arrange(week.start)}>
        <RotateCcw />恢复{week.label}默认
      </button>}
    </div>
    <p className="collection-hint" role="status">
      {manualDay ? (day === shelf.today ? '今天' : shortDate(day)) + '已自选，其他日期照常轮换。'
        : '点图只换' + (day === shelf.today ? '今天' : shortDate(day)) + '。' +
          (automatic ? '每周一换系列，节日有特别插画。' : '选择上方系列可调整整周。')}
    </p>
    <div className="print-grid week-prints">
      {week.days.map((date, i) => {
        if (date > '2100-12-31' || date < '1900-01-01') return null
        const p = shelf.current(date)
        const pick = automatic ? dailyPick(date, shelf.events) : undefined
        const manual = shelf.state.choices[date] ?? legacyChoice(date)
        const reason = manual ? '自选' : date < shelf.today && shelf.state.history[date] && p.id !== scheduledId(shelf, date) ? '已记录'
          : pick?.print.id === p.id ? pick.reason : undefined
        const offline = !week.once && shelf.state.mode === 'online' && !shelf.available.has(dailyPhoto(date).id) &&
          !shelf.state.choices[date] && !shelf.state.history[date]
        return <div key={date} className="week-print" data-current={date === day}>
          <time dateTime={date} data-special={!!reason} title={weekdays[i]}>
            {reason || weekdays[i]} · {shortDate(date)}
          </time>
          <Thumb print={p} onClick={() => choose(p)}>
            {offline ? '暂用插画' : p.title}
          </Thumb>
        </div>
      })}
    </div>
  </>
}

export function Collection({ day, print, weeks, show, select }: Browse & { day: string; print: Print }) {
  const shelf = usePostcards()
  const { state, available, skin, album, today, ready } = shelf
  const groups = state.groups || []
  const group = groups.find(g => g.id === show)
  const selectedWeek = weeks.find(w => w.start === show)
  const list = unique([...drawings, ...classic, skin, ...album, ...Array.from(available.values()).filter(p => p.author)])
  const names = [...new Set(list.map(p => p.chapter))]
  const first = weekly.find(p => p.chapter === show)
  const target = group?.id || (first && seriesId(first))
  const personal = group && seriesFor(shelf, group.id)
  const visible = group ? personal?.prints || [] : show ? list.filter(p => p.chapter === show) : list
  const date = day === today ? '今天' : shortDate(day)
  const manual = state.choices[day] ?? legacyChoice(day)
  const assigned = weeks.filter(w => w.once && w.id === target).map(w => w.label).join('、')
  const choose = (p: Print) => shelf.remember(day, p.id, true)
  const rule = target ? '从周一排起，' +
    (visible.length < 7 ? '不足七张会循环。' : visible.length > 7 ? '取前七张。' : '每天一张。') :
    weeks[0].id.startsWith('series-') && !weeks[0].once ? '每周一换系列，节日有特别插画。' : '选择系列或分组可安排整周。'

  return <section className="collection" aria-label="明信片选图">
    <Categories names={names} current={show} select={select}>
      {!groups.length && <GroupEditor onDone={select} />}
    </Categories>
    {!!groups.length && <div className="group-index">
      <div className="series-index" role="group" aria-label="我的分组">
        {groups.map(g => <button key={g.id} aria-pressed={g.id === show} title={g.name}
          onClick={() => select(g.id)}>{g.name}</button>)}
        <GroupEditor onDone={select} />
      </div>
      {group && <GroupEditor key={group.id} group={group} onDone={select} />}
    </div>}

    {selectedWeek ? <WeekPreview week={selectedWeek} day={day} choose={choose} /> : <>
      {target && <div className="collection-line">
        <strong>{visible.length} 张 · 按顺序轮换</strong>
        <div className="schedule-actions">
          {weeks.filter(w => w.editable).map(w => {
            const applied = w.once && w.id === target
            const label = applied ? '撤销' + w.label + '安排' : '设为' + w.label
            return <button type="button" key={w.start} disabled={!ready || !visible.length} aria-pressed={applied}
              aria-label={label} title={label + ' · ' + w.range}
              onClick={() => shelf.arrange(w.start, applied ? undefined : target)}>
              {applied ? <RotateCcw /> : <CalendarDays />}{applied ? '撤销' + w.label : label}
            </button>
          })}
        </div>
      </div>}
      <p className="collection-hint" role="status">
        {assigned ? assigned + '已安排。' : ''}
        {manual ? date + '已自选，整周安排会保留这张图。' : '点图只换' + date + '。' + rule}
      </p>
      {group && !visible.length && <p className="album-empty">没有可用的图片，请编辑分组重新选择。</p>}
      <div className="print-grid" key={show}>{visible.map(p =>
        <Thumb key={p.id} print={p} selected={p.id === print.id} onClick={() => choose(p)}>
          {p.personal && p.id !== 'skin' ? '照片 ' + (album.indexOf(p) + 1) : p.title}
        </Thumb>)}
      </div>
    </>}
  </section>
}
