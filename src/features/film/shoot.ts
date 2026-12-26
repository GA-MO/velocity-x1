import { CABINS, PAINTS } from '../configurator'
import { createStage } from '../stage'
import { SIGNS } from './cues'
import { createPlayer, type PlayerOptions } from './player'
import { sharpestRatio } from './quality'
import { rehearse } from './rehearse'

const DELIVERY = 0.75
const FACE = 'italic 900 40px "Sofia Sans Extra Condensed Variable"'

interface ShootOptions extends Omit<PlayerOptions, 'stage'> {
  canvas: HTMLCanvasElement
  isOver: () => boolean
  onProgress: (share: number) => void
}

export async function shoot({ canvas, isOver, onProgress, ...options }: ShootOptions) {
  const { choice } = options
  await document.fonts.load(FACE).catch(() => [])
  const stage = await createStage({
    canvas,
    finish: PAINTS[choice.paint].finish,
    textile: CABINS[choice.cabin].textile,
    signs: SIGNS,
    pixelRatio: sharpestRatio(),
    onProgress: (share) => onProgress(share * DELIVERY)
  })
  if (!isOver())
    await rehearse(stage, canvas, (share) => onProgress(DELIVERY + share * (1 - DELIVERY)))
  if (isOver()) {
    stage.dispose()
    return null
  }
  const player = createPlayer({ stage, ...options })
  return {
    ...player,
    dispose: () => {
      player.dispose()
      stage.dispose()
    }
  }
}
