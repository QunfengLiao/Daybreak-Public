import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppWindow, ChevronUp, CornerDownLeft, FileText, Folder, FolderOpen, PenLine, Plus, Search, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { Button, Input, Switch } from '../../../controls/src/components/ui/fields'
import { captureKey, openCapture, setShortcut } from '../../platform/capture'
import { desktop, places, type Place } from '../../platform/notebook'
import './react-places.css'

const groups = [
  { key: 'folder', name: '文件夹', Icon: Folder, hint: '课件目录、项目资料' },
  { key: 'file', name: '文档', Icon: FileText, hint: '笔记、照片、影音' },
  { key: 'app', name: '应用', Icon: AppWindow, hint: '电脑上的常用软件' },
] as const
const shortcut = navigator.userAgent.includes('Macintosh') ? '⌘ K' : 'Ctrl K'

type Launcher = {
  items: Place[]
  busy: boolean
  show: () => void
  run: (action: Parameters<typeof places>[0], id?: number) => Promise<void>
}
const PlacesContext = createContext<Launcher | null>(null)

// Shared by all four sections. Only the native picker can supply a new target.
export function PlacesProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [items, setItems] = useState<Place[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [warning, setWarning] = useState('')
  const running = useRef(false)
  const previous = useRef<HTMLElement | null>(null)

  async function run(action: Parameters<typeof places>[0], id?: number) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setWarning('')
    try {
      setItems(await places(action, id))
      if (action === 'open') setOpen(false)
    } catch (error) {
      setWarning(
        error === 'missing'
          ? '目标已移动或不再可用，请重新添加。'
          : error === 'invalid_page'
            ? '请选择本机文件夹、受支持的文档或应用。'
            : action === 'open'
              ? '未能打开，请检查文件位置和默认应用。'
              : '未能更新常用入口，请重试。',
      )
      if (action === 'open') {
        if (!document.querySelector('[role=dialog]') && document.activeElement instanceof HTMLElement)
          previous.current = document.activeElement
        setOpen(true)
      }
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  function show() {
    previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setOpen(true)
    void run('list')
  }
  useEffect(() => {
    if (!desktop || !enabled) return
    void run('list')
    let composing = false
    function start() {
      composing = true
    }
    function end() {
      composing = false
    }
    function shortcutKey(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        composing ||
        event.isComposing ||
        event.keyCode === 229 ||
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== 'k' ||
        document.querySelector(
          'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
        )
      )
        return
      event.preventDefault()
      if (!event.repeat) show()
    }
    window.addEventListener('compositionstart', start, true)
    window.addEventListener('compositionend', end, true)
    window.addEventListener('keydown', shortcutKey)
    return () => {
      window.removeEventListener('compositionstart', start, true)
      window.removeEventListener('compositionend', end, true)
      window.removeEventListener('keydown', shortcutKey)
    }
  }, [enabled])

  if (!desktop) return children
  const launcher = { items, busy, run, show }
  return (
    <PlacesContext.Provider value={launcher}>
      {children}
      <Dialog.Root open={enabled && open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="scrim" />
          <Dialog.Content
            className="panel insert slip launcher"
            onOpenAutoFocus={(event) => {
              if (items.length) event.preventDefault()
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              previous.current?.focus({ preventScroll: true })
              previous.current = null
            }}
          >
            <LaunchSheet {...launcher} warning={warning} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </PlacesContext.Provider>
  )
}

function QuickSettings() {
  const [global, setGlobal] = useState(() => localStorage.getItem(captureKey) === 'yes')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function toggle(enabled: boolean) {
    setBusy(true)
    setError('')
    try {
      await setShortcut(enabled)
      setGlobal(enabled)
      localStorage.setItem(captureKey, enabled ? 'yes' : 'no')
    } catch {
      setError('快捷键可能已被占用，请点「快速记录」打开。')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="quick-settings">
        <Button variant="ghost" onClick={() => void openCapture().catch(() => setError('未能打开快速记录。'))}>
          <PenLine />快速记录
        </Button>
        <span title="开启后，在其他应用里也能使用">全局 Ctrl + Alt + N</span>
        <Switch
          checked={global} disabled={busy} aria-label="全局快速记录快捷键"
          onCheckedChange={(value) => void toggle(value)}
        />
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  )
}

function LaunchSheet({ items, busy, run, warning }: Launcher & { warning: string }) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const field = useRef<HTMLInputElement>(null)
  const composing = useRef(false)
  const selected = useRef<HTMLDivElement>(null)
  const hasItems = items.length > 0
  useEffect(() => {
    if (hasItems) field.current?.focus({ preventScroll: true })
  }, [hasItems])
  const term = hasItems ? query.trim().toLowerCase() : ''
  const sections = groups.map((group) => ({
    ...group,
    rows: items.filter((item) => item.kind === group.key && item.name.toLowerCase().includes(term)),
  }))
  const matches = sections.flatMap((group) => group.rows)
  const active = matches[index] ?? matches[0]
  useEffect(() => {
    selected.current?.scrollIntoView({ block: 'nearest' })
  }, [active?.id])

  function search(value: string) {
    setQuery(value)
    setIndex(0)
  }

  return (
    <>
      <div className="insert-heading">
        <Dialog.Title>常用入口</Dialog.Title>
        <kbd>{shortcut}</kbd>
        <Dialog.Close asChild>
          <Button variant="ghost" className="close" aria-label="关闭常用入口">
            <X />
          </Button>
        </Dialog.Close>
      </div>
      <Dialog.Description>从本机选择，移除入口会保留原文件。</Dialog.Description>
      <QuickSettings />
      {items.length ? (
        <div className="launch-search">
          <Search />
          <Input
            ref={field}
            role="searchbox"
            aria-label="搜索常用入口"
            placeholder="搜索文件夹、文档或应用"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => search(e.target.value)}
            onCompositionStart={() => {
              composing.current = true
            }}
            onCompositionEnd={() => {
              composing.current = false
            }}
            onKeyDown={(e) => {
              if (composing.current || e.nativeEvent.isComposing || e.keyCode === 229 || busy || !active) return
              if (e.key === 'Enter') {
                e.preventDefault()
                if (!e.repeat) void run('open', active.id)
              } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault()
                setIndex((index + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length)
              }
            }}
          />
          {query && (
            <Button
              variant="ghost"
              className="close"
              aria-label="清空搜索"
              onClick={() => {
                search('')
                field.current?.focus()
              }}
            >
              <X />
            </Button>
          )}
          <span className="sr-only" role="status">
            {active && `第 ${index + 1} 项，共 ${matches.length} 项，${active.name}，按回车打开`}
          </span>
        </div>
      ) : (
        <svg className="launch-art" viewBox="0 0 140 88" fill="none" aria-hidden>
          <ellipse cx="67" cy="79" rx="59" ry="4" fill="var(--line)" />
          <path d="M22 73 15 22Q14 17 19 17L43 15 53 22 111 18Q116 18 116 23L120 70Z" fill="#ae793b" />
          <g transform="rotate(-8 74 31)">
            <rect x="33" y="8" width="75" height="52" rx="2" fill="#fffbef" stroke="#c9b68e" />
            <path d="M42 17h27M42 23h40M42 29h34" stroke="#7b9388" strokeLinecap="round" strokeWidth="2" />
            <path d="M89 8h10v21l-5-4-5 4Z" fill="#ce5c38" />
          </g>
          <path
            d="M22 74 29 38Q30 34 34 34L121 30Q126 30 125 35L117 73Q116 77 111 77H26Q21 77 22 74"
            fill="#e4b769"
          />
          <path d="M35 35 121 31" stroke="#fff2b8" />
          <rect x="40" y="45" width="28" height="9" rx="1" fill="#fff4d5" />
          <path d="M45 49h18" stroke="#b1965a" />
          <path d="M101 79C101 66 112 53 121 49" stroke="#386e5c" strokeWidth="2" />
          <path
            d="M106 66Q93 59 104 48Q108 51 106 66M112 56Q116 39 130 44Q129 55 112 56M105 69Q120 54 128 64Q117 74 105 69"
            fill="#478475"
          />
        </svg>
      )}
      {warning && <div role="alert">{warning}</div>}
      <div
        className="launch-list"
        aria-busy={busy}
        style={
          items.length
            ? { height: `min(436px, calc(35px + var(--hit) * ${items.length + groups.length}))` }
            : undefined
        }
      >
        {sections.map(({ key, name, Icon, hint, rows }) =>
          term && !rows.length ? null : (
            <section key={key}>
              <div className="launch-group">
                <Icon />
                <h3>
                  {name}
                  {!items.length && <small>{hint}</small>}
                </h3>
                <Button
                  variant="ghost"
                  aria-label={key === 'file' ? '添加文件' : '添加' + name}
                  disabled={busy}
                  onClick={async () => {
                    await run(key)
                    search('')
                    field.current?.focus()
                  }}
                >
                  <Plus />
                  添加
                </Button>
              </div>
              {rows.map((item) => (
                <div
                  key={item.id}
                  className="launch-item"
                  ref={item === active ? selected : undefined}
                  data-current={item === active}
                >
                  <Button
                    variant="ghost"
                    className="launch-open"
                    disabled={busy}
                    title={item.name}
                    onClick={() => run('open', item.id)}
                  >
                    <span>{item.name}</span>
                    {item.missing && <small>已移动</small>}
                    {item === active && <CornerDownLeft />}
                  </Button>
                  <Button
                    variant="ghost"
                    className="close"
                    aria-label={'移除' + item.name}
                    title="移除入口"
                    disabled={busy}
                    onClick={async () => {
                      await run('remove', item.id)
                      if (items.length === 1) search('')
                      else setIndex(0)
                      field.current?.focus()
                    }}
                  >
                    <X />
                  </Button>
                </div>
              ))}
            </section>
          ),
        )}
        {term && !matches.length && <p role="status">没找到这个入口，试试其他名称。</p>}
      </div>
      {!!items.length && (
        <footer>
          <span>↑ ↓ 选择</span>
          <span>回车打开</span>
          <span>Esc 关闭</span>
        </footer>
      )}
    </>
  )
}

export default function Places() {
  const launcher = useContext(PlacesContext)
  if (!launcher) return null
  const { items, busy, show, run } = launcher
  return (
    <div className="places">
      <Button
        variant="ghost"
        aria-label="常用"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+k Meta+k"
        title={'常用入口 · ' + shortcut}
        onClick={show}
      >
        <FolderOpen />
        常用
        <ChevronUp />
      </Button>
      {items.slice(0, 3).map((i) => (
        <Button
          key={i.id}
          variant="ghost"
          className="place-link"
          title={i.name}
          disabled={busy}
          onClick={() => run('open', i.id)}
        >
          {i.name}
        </Button>
      ))}
    </div>
  )
}
