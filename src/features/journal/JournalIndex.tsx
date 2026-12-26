import { useEffect, useRef, useState } from 'react'
import { BookOpenText, ChevronRight, Image, Search } from 'lucide-react'
import { Button, Input } from '../../../controls/src/components/ui/fields'
import { ClosePage, PaperPage } from '../../../controls/src/components/ui/layers'
import { journalEntries, type JournalEntry } from '../../platform/notebook'

function Excerpt({ text, query }: { text: string; query: string }) {
  const term = query.trim()
  const start = term ? text.toLowerCase().indexOf(term.toLowerCase()) : -1
  if (start < 0) return <span>{text || '这一页有一张照片'}</span>
  const prefix = Array.from(text.slice(0, start))
  return (
    <span>
      {prefix.length > 5 ? '…' + prefix.slice(-5).join('') : prefix.join('')}
      <mark>{text.slice(start, start + term.length)}</mark>
      {text.slice(start + term.length)}
    </span>
  )
}

type Props = { day: string; select: (day: string) => void; saving: boolean }

export default function JournalIndex({ day, select, saving }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<JournalEntry[]>([])
  const [more, setMore] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const current = useRef(0)
  async function read(value: string, token: number, before?: string) {
    setWaiting(true)
    setFailed(false)
    try {
      const items = await journalEntries(value, before)
      if (current.current !== token) return
      setRows((old) => before ? [...old, ...items] : items)
      setMore(items.length === 40)
    } catch {
      if (current.current === token) setFailed(true)
    } finally {
      if (current.current === token) setWaiting(false)
    }
  }
  useEffect(() => {
    if (!open) return
    const token = ++current.current
    setRows([])
    setWaiting(true)
    setMore(false)
    setFailed(false)
    const timer = setTimeout(() => void read(query, token), query ? 140 : 0)
    return () => {
      ++current.current
      clearTimeout(timer)
    }
  }, [open, query, retry, saving])
  return (
    <PaperPage
      title="日记目录"
      description="查找已保存的日记，点一下就能翻到那天。"
      closeLabel="关闭日记目录"
      contentClassName="journal-index"
      open={open}
      onOpenChange={(show) => {
        if (!show) setQuery('')
        setOpen(show)
      }}
      trigger={
        <Button className="journal-tool" variant="ghost" title="日记目录" aria-label="日记目录">
          <BookOpenText />
        </Button>
      }
    >
      <label className="journal-search">
        <Search />
        <Input
          type="search" aria-label="查找日记" placeholder="输入关键词或日期，如 12-26" maxLength={120}
          value={query} onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="journal-results" aria-busy={waiting}>
        {rows.map((item) => (
          <ClosePage asChild key={item.day}>
            <button onClick={() => select(item.day)} aria-current={day === item.day ? 'date' : undefined}>
              <time dateTime={item.day}>{item.day.replaceAll('-', '.')}</time>
              <Excerpt text={item.excerpt} query={query} />
              {item.photo && <Image aria-label="有照片" />}
              <ChevronRight />
            </button>
          </ClosePage>
        ))}
        {failed ? (
          <p role="alert">目录未能打开。<Button variant="ghost" onClick={() => setRetry(retry + 1)}>重新读取</Button></p>
        ) : waiting ? <p role="status">正在翻阅…</p> : !rows.length ? (
          <p role="status">{query ? '没有找到匹配的日记。' : '写下第一篇日记或贴张照片，就能在这里找到它。'}</p>
        ) : more && (
          <Button variant="ghost" onClick={() => void read(query, current.current, rows.at(-1)?.day)}>更早的日记</Button>
        )}
      </div>
    </PaperPage>
  )
}
