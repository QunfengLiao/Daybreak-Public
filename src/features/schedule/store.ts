import { observable } from '../usePage'
import type { ScheduleRepository } from '../../platform/schedule'
import type { Change, Schedule } from './model'

const messages: Record<string, string> = {
  stale: '日程有新改动。请重新读取，核对后再保存。',
  missing: '这条记录已经变动，请重新读取。',
  invalid_title: '请填写 1 至 120 字的名称。',
  invalid_note: '便签不能超过 1000 字。',
  invalid_day: '请选择手帐内的有效日期。',
  invalid_page: '请核对日期、目标或图片后重试。',
  in_focus: '这件事正在专注中。请先结束专注，再调整安排。',
  pending_draft: '这件事还有草稿，请回到当天保存或取消编辑。',
  newer_database: '请升级 Daybreak 后再打开这本手帐。',
}

type State = { data?: Schedule; busy: boolean; loading: boolean; error: string; stale: boolean }

// Navigation and a quick capture can start overlapping reads. A late reply may
// neither switch years nor replace a just-committed batch with an old snapshot.
export function createSchedule(repo: ScheduleRepository) {
  const store = observable<State>({ busy: false, loading: false, error: '', stale: false })
  let ticket = 0
  async function load(year: number, pictures: boolean) {
    if (store.read().busy) return false
    const current = ++ticket
    store.update({ loading: true })
    try {
      const data = await repo.read(year, pictures)
      if (current !== ticket) return false
      store.update({ data, loading: false, error: '', stale: false })
      return true
    } catch (e) {
      if (current === ticket) store.update({
        loading: false, stale: true, error: messages[String(e)] || '日程暂时无法读取，请重试。',
      })
      return false
    }
  }

  async function save(change: Change, expected?: number) {
    const { busy, stale, data } = store.read()
    if (busy || stale || !data) return
    ++ticket
    store.update({ busy: true, loading: false, error: '' })
    try {
      const next = await repo.edit(data.year, data.pictures, expected ?? data.revision, change)
      store.update({ data: next, busy: false })
      return next
    } catch (e) {
      const key = String(e)
      store.update({
        busy: false, error: messages[key] || '未能保存，更改仍在这里。请检查存储空间后重试。',
        stale: key === 'stale' || key === 'missing',
      })
    }
  }
  return { ...store, load, save }
}
