import { invoke } from '@tauri-apps/api/core'
import { pages } from './pages'
import type { Day, PlanRepository, Change } from '../features/plans/model'

// Keep SQL, paths and native APIs outside the components. No browser storage fallback.
export const plans: PlanRepository = {
  draftPages: pages,
  read: day => invoke<Day>('get_day', { day }),
  save: (input, draftRevision) => invoke<Day>('save_plan', { input, draftRevision }),
  remove: (input, draftRevision) => invoke<Day>('remove_plan', { input, draftRevision }),
  prioritize: input => invoke<Day>('set_priority', { input }),
  complete: input => invoke<Day>('set_completed', { input }),
}

type Continuation = { nextRevision: number; nextId: string; note: string }

export function continuePlan(input: Change<Continuation>) {
  return invoke<Day>('continue_plan', { input })
}
