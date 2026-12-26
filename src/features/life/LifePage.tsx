import { useMemo } from 'react'
import { CakeSlice, CalendarHeart, ChevronRight, Flag, Heart, Pencil, Plus, Sprout } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { describe, modes, prettyDate, ruleLabel, type Mode } from './dates'
import type { LifeBook } from './useLife'
import OccasionArt from './OccasionArt'
import Share from '../share/Share'
import CycleDialog from './CycleDialog'
import OccasionEditor from './OccasionEditor'
import './react-life.css'

const icons = { birthday: CakeSlice, together: Heart, annual: CalendarHeart, since: Sprout, until: Flag }
const hints = {
  birthday: '公历或农历，每年提醒',
  annual: '记住每一年的这一天',
  together: '相伴的天数和每个周年',
  until: '离期待的日子还有多久',
  since: '从那天起，已经过了多久',
}

type Row = ReturnType<typeof describe>

function Memory({ row, featured, edit, today }: { today: string; row: Row; featured?: boolean; edit: LifeBook['edit'] }) {
  const { event, days, target, prefix, rule, milestone } = row
  const Icon = icons[event.mode]
  return (
    <div className={'memory-entry' + (featured ? ' featured' : '')}>
      <button
        className={'memory ' + (featured ? 'memory-feature' : 'memory-row')}
        data-kind={event.mode}
        aria-label={'编辑' + event.title}
        aria-describedby={'details-' + event.id}
        onClick={() => edit(event)}
      >
        <span className="memory-image">
          <OccasionArt mode={event.mode} image={event.image} />
        </span>
        <span className="memory-text" id={'details-' + event.id}>
          <span className="memory-kind">
            <Icon />
            {modes[event.mode]}
            {rule && <small>每年 · {ruleLabel(rule)}</small>}
            <Pencil className="memory-pencil" />
          </span>
          <strong>{event.title}</strong>
          <span className="memory-count">
            {prefix}
            {!!days && !!target && (
              <>
                <b>{Math.abs(days)}</b>天
              </>
            )}
          </span>
          <span className="memory-date">
            {prettyDate(target)}
            {milestone && ' · ' + milestone}
          </span>
        </span>
      </button>
      {target && <Share subject={{ kind: 'occasion', day: today, event }} label={featured ? '分享日签' : undefined} />}
    </div>
  )
}

export default function LifePage({ today, book }: { today: string; book: LifeBook }) {
  const { events, ready, busy, error, editing, edit, refresh, stale } = book
  const [featured, ...more] = useMemo(
    () => events.map((e) => describe(e, today)).sort((a, b) => Math.abs(a.days) - Math.abs(b.days)),
    [events, today],
  )

  function add(mode: Mode = 'until') {
    edit({ id: crypto.randomUUID(), title: '', mode, date: today })
  }

  return (
    <>
      {error && (
        <div role="alert">
          {error}
          <Button variant="ghost" disabled={busy} onClick={refresh}>
            重新读取
          </Button>
        </div>
      )}
      {stale && <p role="status">草稿仍保留。请核对内容，或取消后查看最新记录。</p>}
      {editing ? (
        <OccasionEditor key={editing.id} book={book} item={editing} today={today} />
      ) : (
        ready && (
          <section className="spread life-page" aria-label="重要日子">
            <div className="leaf life-main">
              <div className="life-heading">
                <h1>重要日子</h1>
                <span className="rule" />
                <Button className="life-add-mobile" variant="primary" aria-label="添加日子" onClick={() => add()}>
                  <Plus />
                </Button>
              </div>
              {featured ? (
                <Memory today={today} row={featured} featured edit={edit} />
              ) : (
                <div className="life-intro">
                  <div className="memory-print">
                    <OccasionArt mode="together" />
                  </div>
                  <h2>想记住哪一天？</h2>
                </div>
              )}
            </div>
            <div className="leaf life-index">
              <div className="life-heading">
                <h2>{more.length ? '更多日子' : '选择日子类型'}</h2>
                <span className="rule" />
                <Button className="life-add" variant="primary" onClick={() => add()}>
                  <Plus />
                  添加日子
                </Button>
              </div>
              <div className="life-list">
                {more.length
                  ? more.map((row) => <Memory today={today} key={row.event.id} row={row} edit={edit} />)
                  : (Object.keys(modes) as Mode[]).map((mode) => {
                      const Icon = icons[mode]
                      return (
                        <button
                          key={mode}
                          className="life-shortcut"
                          aria-label={modes[mode]}
                          onClick={() => add(mode)}
                        >
                          <Icon />
                          <span>
                            {modes[mode]}
                            <small>{hints[mode]}</small>
                          </span>
                          <ChevronRight />
                        </button>
                      )
                    })}
              </div>
            </div>
            <CycleDialog today={today} />
          </section>
        )
      )}
    </>
  )
}
