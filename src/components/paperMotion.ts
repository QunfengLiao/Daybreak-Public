export type TurnKind = 'open' | 'close' | 'spread' | 'single'

export const unit = (value: number) => Math.min(1, Math.max(0, value))

// A leaf pivots about its bound edge. Match the projected position of the
// other edge to the drag, compensating for the apparent growth in perspective.
export function leafPose(progress: number, direction: number, width: number, grip: number, depth: number) {
  const reach = 1 - 2 * progress
  const side = reach < 0 ? -direction : direction
  const lift = Math.sin(Math.PI * progress)
  const angle = Math.acos(Math.abs(reach))
  const height = 1 + Math.sin(angle) / (2 * depth)
  const twist = side * grip * lift * .02
  return {
    side, lift, back: reach < 0, edge: direction * reach * width / 2,
    height, rise: side * width / 2 * Math.tan(twist) * height,
    transform: `perspective(${width * depth}px) rotateY(${-side * angle}rad) scaleX(${1 / height}) skewY(${twist}rad)`,
  }
}

function ease(t: number) {
  const u = unit(t)
  return u * u * (3 - 2 * u)
}

// Both page blocks rotate about ONE moving spine. A small lead on the front
// board lets us see its reverse before the paper meets. After contact the
// two angles must add up to π: the book is now a single rigid object.
export function bindingPose(progress: number, width: number, single: boolean, opening = false) {
  const t = opening ? 1 - progress : progress
  const page = single ? width : width / 2
  const fold = ease(t / .575)
  const u = unit((t - .31) / .61)
  const settle = Math.sin(Math.PI * unit((t - .92) / .08)) ** 2
  const lean = .22 * fold + .78 * u * u * (1.55 - .55 * u) - .019 * settle
  const front = opening ? Math.acos(1 - 2 * t) : (fold + lean) * Math.PI / 2
  const rear = opening ? 0 : (fold - lean) * Math.PI / 2
  const lift = Math.max(Math.sin(front), Math.sin(rear))
  // On small screens only the right-hand leaf fits. The inside front board
  // enters from beyond the left edge rather than cutting the screen in half.
  // Keep the spine near the gutter until both boards are up. Once their
  // edges meet, most of the weight travels left, toward the resting spine.
  const slide = opening ? t / 2 : .12 * fold + .38 * ease((t - .47) / .45)
  const spine = single ? page * .43 * (1 - Math.cos(rear)) : -page * slide
  const roll = opening || lean === 1 ? 0 : -1.4 * Math.sin(lean * Math.PI)
  const axis = `translateX(${spine}px) rotateZ(${roll}deg)`
  const depth = Math.min(16, Math.max(8, page * .024))
  const hinge = `${axis} perspective(${page * 12}px) translateZ(${-depth * t}px)`
  const left = `${hinge} rotateY(${front}rad)`
  const right = `${hinge} rotateY(${-rear}rad)`
  const edge = (board: string, offset: number) =>
    `${board} translateX(${offset}px) rotateY(90deg) scaleX(${depth / 32})`
  // The outside of the front board is the jacket. Its outer edge stays
  // attached to the end of the page stack, even when the drag is reversed.
  const cloth = `${hinge} rotateY(${front - Math.PI}rad) translateZ(${depth}px)`
  const low = Math.min(-Math.cos(front), 0)
  const high = Math.cos(rear)
  return {
    page, spine, front, rear, lift, left, right, cloth,
    showCover: front >= Math.PI / 2,
    leftEdge: edge(left, -page), rightEdge: edge(right, page),
    shadow: `${axis} translateX(${low * page}px) scale(${high - low},${1 - .032 * lift})`,
    translate: opening ? t : ease(t / .92),
    toolbar: 1 - ease(t / .51),
  }
}
