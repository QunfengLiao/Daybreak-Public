import { invoke } from '@tauri-apps/api/core'
import type { Change, Schedule } from '../features/schedule/model'

export interface ScheduleRepository {
  read(year: number, pictures: boolean): Promise<Schedule>
  edit(year: number, pictures: boolean, revision: number, change: Change): Promise<Schedule>
}

export const schedule: ScheduleRepository = {
  read: (year, pictures) => invoke('get_schedule', { year, pictures }),
  edit: (year, pictures, revision, change) => invoke('edit_schedule', { year, pictures, revision, change }),
}
