import { useState } from 'react'
import { EyeOff, LockKeyhole } from 'lucide-react'
import { Button, Input, Switch } from '../../../controls/src/components/ui/fields'
import { lastDay, reminderAfter, type Cycle } from './cycle'
import { prettyDate, validDay } from './dates'

interface Props {
  data: Cycle
  today: string
  save: (value: Cycle) => Promise<boolean>
  masked: boolean
  onMask: (value: boolean) => void
  protectedEntry: boolean
  privacyError: string
  onProtect: (value: boolean) => void
}

// An interval is just another way to choose a single date. It is never
// persisted as a recurring schedule or inferred from other records.
export default function CycleSettings({ data, today, save, masked, onMask, protectedEntry, onProtect, privacyError }: Props) {
  const [next, setNext] = useState(data.reminder ?? '')
  const [interval, setIntervalDays] = useState<string | null>(null)
  const start = data.entries[0]?.start
  const relative = !!start && interval !== null
  const reminder = relative ? reminderAfter(start, interval) : next
  const invalid = !validDay(reminder) || reminder < today || reminder > lastDay

  async function update(value: string | null) {
    if (await save({ ...data, reminder: value })) {
      setNext(value ?? '')
      setIntervalDays(null)
    }
  }

  return (
    <>
      <div className="reminder-head">
        <h3>下次提醒</h3>
        {start && (
          <Button variant="ghost" onClick={() => setIntervalDays(relative ? null : '')}>
            {relative ? '直接选日期' : '按间隔设置'}
          </Button>
        )}
      </div>
      {relative ? (
        <>
          <label className="cycle-interval">
            自 {prettyDate(start)} 起
            <span>
              <Input
                aria-label="间隔天数"
                type="text"
                maxLength={5}
                inputMode="numeric"
                placeholder="天数"
                value={interval}
                onChange={(e) => setIntervalDays(e.target.value.replace(/\D/g, ''))}
              />
              天后
            </span>
          </label>
          <p role="status">
            {!interval
              ? '从最近一次开始日算起。'
              : !reminder
                ? '请输入有效的间隔天数。'
                : reminder < today
                  ? prettyDate(reminder) + ' 已过，请调整天数。'
                  : '提醒日期为 ' + prettyDate(reminder)}
          </p>
        </>
      ) : (
        <Input
          type="date"
          aria-label="下次提醒"
          min={today}
          max={lastDay}
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
      )}
      <p>仅提醒一次，到期在入口显示圆点，不发系统通知。</p>
      <div className="life-actions">
        {data.reminder && (
          <Button variant="ghost" onClick={() => void update(null)}>
            取消提醒
          </Button>
        )}
        <Button
          variant="primary"
          disabled={invalid || reminder === data.reminder}
          onClick={() => void update(reminder)}
        >
          {reminder && reminder === data.reminder ? '已设置' : '设置提醒'}
        </Button>
      </div>
      <label className="private-label">
        <span>
          <EyeOff />
          隐藏入口名称
        </span>
        <Switch aria-label="隐藏入口名称" checked={masked} onCheckedChange={onMask} />
      </label>
      <p>「岁时」里的入口改称「个人记录」。只隐藏名称，不限制查看。</p>
      {navigator.userAgent.includes('Windows') && (
        <>
          <label className="private-label">
            <span><LockKeyhole />打开时验证身份</span>
            <Switch aria-label="打开时验证身份" checked={protectedEntry} onCheckedChange={onProtect} />
          </label>
          <p>需要 Windows 11 和 Windows Hello。每次打开或关闭保护都要验证。仅限制应用内查看，不加密本机文件。</p>
          {privacyError && <p className="verification-error" role="alert">{privacyError}</p>}
        </>
      )}
    </>
  )
}
