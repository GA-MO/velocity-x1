import { createStageState, type Stage } from '../stage'
import { isTall } from './path'
import { startingRatio } from './quality'
import { STILLS } from './scenes'
import { buildFilm } from './script'
import { aimCamera } from './shots'

const nextFrame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve)
  })

export async function rehearse(
  stage: Stage,
  canvas: HTMLCanvasElement,
  onProgress: (share: number) => void
) {
  const { clientWidth: width, clientHeight: height } = canvas
  const state = createStageState()
  const aspect = width / height
  const film = buildFilm(state)
  stage.setTall(isTall(aspect))
  stage.setSharpness(startingRatio(width, height))
  stage.resize(width, height)

  const run = async ([time, ...rest]: number[]): Promise<void> => {
    if (time === undefined) return
    film.time(time)
    aimCamera(state.camera, time, aspect)
    stage.frame(state, 0, 0)
    onProgress(1 - rest.length / STILLS.length)
    await nextFrame()
    return run(rest)
  }
  await run(STILLS)
  film.kill()
}
