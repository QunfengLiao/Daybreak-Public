import type { PageRepository } from '../../platform/pages'

export interface PlanText { title: string; note: string; category?: string }
export interface Plan extends PlanText {
  id: string
  goal?: string
  priority: boolean
  completed: boolean
}

export interface Day {
  day: string
  revision: number
  undoRevision?: number
  scheduleRevision?: number
  plans: Plan[]
}

export interface Change<T> {
  id: string
  day: string
  revision: number
  value: T
}

export interface PlanRepository {
  draftPages?: PageRepository
  read(day: string): Promise<Day>
  save(input: Change<PlanText>, draftRevision?: number): Promise<Day>
  remove(input: Change<null>, draftRevision?: number): Promise<Day>
  prioritize(input: Change<boolean>): Promise<Day>
  complete(input: Change<boolean>): Promise<Day>
}

export function textProblem({ title, note }: PlanText) {
  if (!title.trim()) return '请写下计划名称'
  if ([...title.trim()].length > 120) return '计划名称请控制在 120 个字以内'
  if ([...note.trim()].length > 1000) return '便签请控制在 1000 个字以内'
  return ''
}
