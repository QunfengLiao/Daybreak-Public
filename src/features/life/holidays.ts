import { shift } from '../plans/calendar'

// Mainland China, State Council annual notices. Each row includes the adjoining
// weekends that are part of the break. Never infer compensatory days from weekday.
type Holiday = [name: string, start: string, length: number, ...workdays: string[]]
const notices: Record<number, Holiday[]> = {
  // https://www.gov.cn/zhengce/zhengceku/202411/content_6986383.htm
  2025: [
    ['元旦', '01-01', 1],
    ['春节', '01-28', 8, '01-26', '02-08'],
    ['清明节', '04-04', 3],
    ['劳动节', '05-01', 5, '04-27'],
    ['端午节', '05-31', 3],
    ['国庆节、中秋节', '10-01', 8, '09-28', '10-11'],
  ],
  // https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm
  2026: [
    ['元旦', '01-01', 3, '01-04'],
    ['春节', '02-15', 9, '02-14', '02-28'],
    ['清明节', '04-04', 3],
    ['劳动节', '05-01', 5, '05-09'],
    ['端午节', '06-19', 3],
    ['中秋节', '09-25', 3],
    ['国庆节', '10-01', 7, '09-20', '10-10'],
  ],
  // https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm
  2027: [
    ['元旦', '01-01', 3],
    ['春节', '02-05', 9, '01-31', '02-14'],
    ['清明节', '04-03', 3],
    ['劳动节', '05-01', 5, '05-08'],
    ['端午节', '06-09', 1],
    ['中秋节', '09-15', 1],
    ['国庆节', '10-01', 7, '09-26', '10-09'],
  ],
}

const schedule = new Map<string, { mark: '休' | '班'; description: string }>()
for (const [year, rows] of Object.entries(notices)) {
  for (const [name, start, length, ...workdays] of rows) {
    for (let i = 0; i < length; i++) {
      schedule.set(shift(year + '-' + start, i), { mark: '休', description: name + '放假' })
    }
    for (const day of workdays) {
      schedule.set(year + '-' + day, { mark: '班', description: name + '调休上班' })
    }
  }
}

export const daySchedule = (key: string) => schedule.get(key)
