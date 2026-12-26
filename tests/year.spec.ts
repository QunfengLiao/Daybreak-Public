import { expect, it } from 'vitest'
import { summarize } from '../src/features/notebook/year'

it('counts a local day only once across all chapters and separates years',()=>{
  const result = summarize(2028,[
    { day:'2028-02-29',plans:2,done:1,words:3 }, { day:'2028-01-01',plans:0,done:0,words:0 },
  ],[2027,2028].map(y => ({label:'读书',endedAt:new Date(y,1,y===2028?29:28,22,0).getTime(),elapsedMs:120000})))
  expect(result.totals).toEqual({days:1,done:1,journals:1,words:3,ms:120000})
  expect(result.months[1].days.has(29)).toBe(true)
  expect(result.months[1].length).toBe(29)
})
