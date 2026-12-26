import type { Matte } from '../stage'
import { isTall } from './path'

export interface Screen {
  width: number
  height: number
  glass: number
}

export interface Room {
  matte: Matte
  aspect: number
  aside: number
  lift: number
}

const DRAWN = { tall: 844, wide: 900 }
const HEADER = 64
const SHORT = 448
const LAPTOP = 1024
const TEXT = {
  phone: { words: 197, controls: 357 },
  short: { words: 150, controls: 222 },
  laptop: { words: 238, controls: 126 }
}
const TALL_AT_MOST = 0.895
const WIDE_AT_LEAST = 1.28

export function matteFor({ width, height, glass }: Screen): Matte {
  const text = height < SHORT ? TEXT.short : width < LAPTOP ? TEXT.phone : TEXT.laptop
  const words = glass - text.words
  const controls = glass - text.controls
  const place = (tall: number, drawn: number, room: number) => {
    const top = Math.min(room - tall, HEADER * (1 - tall / drawn))
    return { left: 0, top: Math.max(0, top), height: tall, words, controls }
  }
  if (isTall(width / height) && height >= SHORT) {
    const free = (words - HEADER) / (DRAWN.tall - TEXT.phone.words - HEADER)
    const tall = Math.max(width / TALL_AT_MOST, Math.min(glass, DRAWN.tall * free))
    return place(tall, DRAWN.tall, glass)
  }
  const below = Math.max(height / 2, (height - HEADER) / (1 - HEADER / DRAWN.wide))
  const room = height < SHORT ? below : height
  return place(Math.min(room, width / WIDE_AT_LEAST), DRAWN.wide, height)
}

export function measureRoom(screen: Screen, panel: number): Room {
  const matte = matteFor(screen)
  const aspect = screen.width / matte.height
  if (screen.width < LAPTOP && screen.width / screen.height > 1.2) {
    const left = Math.min(panel + 8, screen.width * 0.7)
    const controls = matte.top + 0.86 * matte.height
    return { matte: { ...matte, left, controls }, aspect, aside: left / screen.width, lift: 0 }
  }
  const middle = ((HEADER + matte.controls) / 2 - matte.top) / matte.height
  return { matte, aspect, aside: 0, lift: screen.width < LAPTOP ? 2 * middle - 1 : -0.2 }
}
