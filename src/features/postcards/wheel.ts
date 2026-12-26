// One horizontal mouse/trackpad gesture means one picture, including momentum.
// Vertical wheel events stay with the reading surface.
export function pictureWheel(advance: (step: number) => void) {
  let time = 0
  let distance = 0
  let moved = false
  return (e: WheelEvent) => {
    const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX
    if (e.ctrlKey || e.metaKey || !dx || (!e.shiftKey && Math.abs(dx) < 1.25 * Math.abs(e.deltaY))) return
    e.preventDefault()
    if (e.timeStamp - time > 150) {
      distance = 0
      moved = false
    }
    time = e.timeStamp
    distance += dx * (e.deltaMode === 1 ? 16 : 1)
    if (!moved && Math.abs(distance) > 24) {
      advance(Math.sign(distance))
      moved = true
    }
  }
}
