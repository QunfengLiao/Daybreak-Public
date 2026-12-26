import type { Skin } from '../skins/appearance'
import lighthouse from '../../assets/beacon.svg'

// Only ship the already bundled, locally illustrated prints. A user photo
// stays independent: synchronising the skin never replaces a stored cover.
export const jackets = {
  paper:     { name: '灯塔手札', image: lighthouse },
  petal:     { name: '春山来信', image: '/postcards/p36.webp' },
  coast:     { name: '海上渡轮', image: '/postcards/p08.webp' },
  lilac:     { name: '云端小船', image: '/postcards/p33.webp' },
  editorial: { name: '靠窗的座位', image: '/postcards/p27.webp' },
  poster:    { name: '早班电车', image: '/postcards/p01.webp' },
  cinema:    { name: '晚场电影', image: '/postcards/p05.webp' },
  forest:    { name: '极光夜宿', image: '/postcards/p21.webp' },
} satisfies Record<Skin, { name: string; image: string }>

export function jacketFor(skin: Skin, pinned?: Skin): Skin {
  if (pinned && Object.hasOwn(jackets, pinned)) return pinned
  return Object.hasOwn(jackets, skin) ? skin : 'paper'
}
