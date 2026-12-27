import { bindingPose, leafPose, unit, type TurnKind } from './paperMotion'

// One inert print supplies the rotating face. Keep the real editors mounted
// and stationary beneath it. Do not copy hidden chapters or the photo reel.
function printFace(source: HTMLElement, holder: HTMLElement) {
  const chapter = source.querySelector<HTMLElement>(':scope > .chapter:not([hidden])')
  if (!chapter) return
  const copy = source.cloneNode(false) as HTMLElement
  copy.removeAttribute('style')
  const ribbon = source.querySelector(':scope > .ribbon')
  if (ribbon) copy.append(ribbon.cloneNode(true))
  const content = chapter.cloneNode(true) as HTMLElement
  // The printed copy must never freeze a chapter's fade-in at opacity zero.
  content.style.removeProperty('transform')
  content.style.removeProperty('opacity')
  copy.append(content)
  for (const node of copy.querySelectorAll('.picture-strip > [aria-hidden=true], input[type=file]')) node.remove()
  for (const node of copy.querySelectorAll('[id],[name],[autofocus]')) {
    node.removeAttribute('id')
    node.removeAttribute('name')
    node.removeAttribute('autofocus')
  }
  // The original SVG definitions stay mounted for references such as url(#sun).
  const scrolls = '.chapter,.agenda-body,textarea,.plan-rows'
  const positions = Array.from(source.querySelectorAll<HTMLElement>(scrolls))
    .filter(node => chapter.contains(node)).map(node => node.scrollTop)
  holder.replaceChildren(copy)
  copy.querySelectorAll<HTMLElement>(scrolls).forEach((node, i) => {
    if (positions[i]) node.scrollTop = positions[i]
  })
}

// The pointer, animated release and cancellation all use this same projection.
// Measure the paper once at pickup, never in the projection calculations.
export function turnSurface(leaf: HTMLElement, kind: TurnKind, direction: number, width: number) {
  const paper = leaf.parentElement!
  const book = paper.parentElement!
  const nav = book.previousElementSibling as HTMLElement
  const current = paper.querySelector<HTMLElement>(':scope > .page-contents:not([hidden])')!
  const cover = paper.querySelector<HTMLElement>(':scope > .hardcover')
  const reveal = leaf.querySelector<HTMLElement>('.reveal')!
  const panel = leaf.querySelector<HTMLElement>('.turn-panel')!
  const print = leaf.querySelector<HTMLElement>('.turn-print')!
  const light = leaf.querySelector<HTMLElement>('.turn-light')!
  const shade = leaf.querySelector<HTMLElement>('.turn-shadow')!
  const rim = leaf.querySelector<HTMLElement>('.turn-rim')!
  const stack = leaf.querySelector<HTMLElement>('.turn-stack')!
  const wash = leaf.querySelector<HTMLElement>('.turn-wash')!
  const single = matchMedia('(max-width:820px)').matches
  const binding = kind === 'close' || kind === 'open'
  const desk = book.parentElement!.querySelector<HTMLElement>('.morning-desk')!
  const jacket = kind === 'open' ? cover! : reveal
  const height = paper.clientHeight
  const spreadBox = paper.getBoundingClientRect()
  const clearance = Math.max(1, innerHeight - spreadBox.bottom)
  // Read the CSS landing spot once. Keeping the print at its final aspect
  // ratio prevents the lettering and photos stretching on wide monitors.
  const rest = binding ? desk.querySelector('.desk-rest')!.getBoundingClientRect() : spreadBox
  const x = rest.left + rest.width / 2 - spreadBox.left - width / 2
  const y = rest.top + rest.height / 2 - spreadBox.top - spreadBox.height / 2
  const scaleX = rest.width / (single ? width : width / 2)
  const scaleY = rest.height / spreadBox.height
  const depth = Math.max(7, height / (2.6 * clearance))
  const maxGrip = Math.min(1, clearance * 30 / width)
  let back = false
  function refresh() {
    const source = back ? reveal.querySelector<HTMLElement>('.page-contents') : current
    if (source) printFace(source, print)
  }
  const observer = new MutationObserver(() => { if (back || binding) refresh() })
  leaf.dataset.turn = kind
  leaf.classList.toggle('back', direction < 0)
  if (kind === 'spread' || (binding && !single)) {
    refresh()
    panel.classList.toggle('left', kind === 'spread' && direction < 0)
  }
  if (kind === 'spread') {
    // A single fast flick may pass the spine before the other date has loaded.
    observer.observe(reveal, { childList: true, subtree: true, characterData: true })
  }
  if (binding) {
    paper.classList.add('closing-book')
    book.classList.add('folding')
    // The readable chapter mounts on the first frame of opening.
    if (kind === 'open') observer.observe(current, { childList: true, subtree: true, characterData: true })
  }
  function bind(progress: number) {
    const pose = bindingPose(progress, width, single, kind === 'open')
    const t = pose.translate
    const zoomX = 1 + (scaleX - 1) * t
    const zoomY = 1 + (scaleY - 1) * t
    paper.style.transform = `translate(${x * t}px,${y * t}px) rotate(calc(var(--desk-angle) * ${t})) scale(${zoomX},${zoomY})`
    desk.style.opacity = String(t * t * (3 - 2 * t))
    desk.style.visibility = 'visible'
    nav.style.visibility = 'visible'
    nav.style.opacity = String(pose.toolbar)
    current.style.transform = wash.style.transform = pose.right
    panel.style.transform = pose.left
    light.style.opacity = String(Math.sin(pose.front) * .86)
    wash.style.opacity = String(pose.lift * .94)
    shade.style.transform = pose.shadow
    shade.style.opacity = String(.92 - pose.lift * .35)
    stack.style.transform = pose.leftEdge
    rim.style.transform = pose.rightEdge
    jacket.style.transform = pose.cloth + ` scale(${1 / scaleX},${1 / scaleY})`
    if (kind === 'open') jacket.style.opacity = pose.showCover ? '1' : '0'
    else jacket.style.visibility = pose.showCover ? 'visible' : 'hidden'
    panel.style.visibility = pose.showCover ? 'hidden' : ''
  }
  function spread(progress: number, grip: number) {
    const pose = leafPose(progress, direction, width, grip * maxGrip, depth)
    const { side, lift, edge } = pose
    if (back !== pose.back) {
      back = pose.back
      panel.classList.toggle('left', side < 0)
      refresh()
    }
    panel.style.transform = pose.transform
    light.style.opacity = String(lift)
    shade.style.transform = `translateX(${edge}px) scaleX(${side * (.22 + .78 * lift)})`
    shade.style.opacity = String(lift * unit(Math.abs(1 - 2 * progress) * 5))
    rim.style.transform = `translate(${edge}px,${pose.rise}px) scale(${direction * lift ** 4},${pose.height})`
    rim.style.opacity = String(lift ** 3)
  }
  function peel(progress: number, grip: number) {
    const lift = Math.sin(Math.PI * progress)
    const edge = width * (1 - progress)
    reveal.style.clipPath = direction > 0
      ? `inset(0 0 0 ${edge}px)` : `inset(0 ${edge}px 0 0)`
    const x = direction > 0 ? edge : width - edge
    const slant = (grip * 3 - direction * 1.5) * lift
    rim.style.transform = `translateX(${x}px) skewX(${slant}deg) scaleX(${direction * lift})`
    shade.style.transform = `translateX(${x}px) scaleX(${direction * lift})`
    shade.style.opacity = String(lift)
  }
  return {
    travel: Math.max(1, rest.right - spreadBox.left),
    paint: binding ? bind : kind === 'spread' ? spread : peel,
    destroy() {
      observer.disconnect()
      print.replaceChildren()
      if (binding) {
        current.style.removeProperty('transform')
        jacket.style.removeProperty('transform')
        jacket.style.removeProperty('opacity')
        nav.style.removeProperty('visibility')
        nav.style.removeProperty('opacity')
        paper.style.removeProperty('transform')
        desk.style.removeProperty('opacity')
        desk.style.removeProperty('visibility')
        book.classList.remove('folding')
        paper.classList.remove('closing-book')
      }
      for (const layer of [reveal, panel, shade, wash, light, rim, stack]) layer.removeAttribute('style')
      panel.classList.remove('left')
      leaf.classList.remove('back')
      delete leaf.dataset.turn
    },
  }
}
