import type { SceneId } from './scenes'

export interface PlayerSnapshot {
  scene: SceneId
  isPlaying: boolean
  hasHands: boolean
  isNamed: boolean
  isSigned: boolean
  isOver: boolean
}

export const FIRST_FRAME: PlayerSnapshot = {
  scene: 'opening',
  isPlaying: false,
  hasHands: false,
  isNamed: false,
  isSigned: false,
  isOver: false
}
