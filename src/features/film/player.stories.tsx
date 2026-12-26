import { expect, fn, waitFor } from 'storybook/test'
import preview from '#storybook/preview'
import { DEFAULT_CHOICE } from '../configurator'
import type { Stage } from '../stage'
import { createPlayer } from './player'
import { FILM_SECONDS, PACE } from './scenes'
import { FIRST_FRAME } from './snapshot'
import { timecode } from './timecode'

function Track() {
  return (
    <div data-testid='track' style={{ height: `${FILM_SECONDS * PACE + 240}svh` }}>
      <div data-testid='root' className='sticky top-0 h-svh'>
        <canvas className='block size-full' />
        <p className='absolute top-0 left-0 p-gutter text-lg'>
          <span data-live='timecode' />
        </p>
        <button type='button' className='absolute bottom-0 left-0 p-gutter'>
          Pause
        </button>
      </div>
    </div>
  )
}

const meta = preview.meta({ title: 'film/player', component: Track })

function find(within: HTMLElement, selector: string): HTMLElement {
  const element = within.querySelector<HTMLElement>(selector)
  if (!element) throw new Error(`no ${selector}`)
  return element
}

function open(bench: HTMLElement) {
  window.scrollTo(0, 0)
  const canvas = bench.querySelector('canvas')
  if (!canvas) throw new Error('no canvas')
  const stage: Stage = {
    canvas,
    car: {
      paint: { change: fn(), wipe: { value: 1 } },
      cloth: { change: fn() },
      setWheels: fn()
    },
    signs: { place: fn(), widthOver: () => 5 },
    resize: fn(),
    sharpest: () => 1,
    setSharpness: fn(),
    setTall: fn(),
    frame: fn(),
    dispose: fn()
  }
  const track = find(bench, "[data-testid='track']")
  let snapshot = FIRST_FRAME
  const player = createPlayer({
    stage,
    track,
    root: find(bench, "[data-testid='root']"),
    still: false,
    choice: DEFAULT_CHOICE,
    onChange: (next) => {
      snapshot = next
    }
  })
  return {
    player,
    track,
    stage,
    button: find(bench, 'button'),
    now: () => snapshot,
    shown: () => find(bench, "[data-live='timecode']").textContent
  }
}

const wait = (milliseconds: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })

export const PlaysUntilItCloses = meta.story({
  play: async ({ canvasElement }) => {
    const { player, now } = open(canvasElement)
    player.roll()
    await waitFor(() => expect(window.scrollY).toBeGreaterThan(40))
    await expect(now().isPlaying).toBe(true)
    player.dispose()
    const { scrollY } = window
    await wait(300)
    await expect(window.scrollY).toBe(scrollY)
  }
})

export const StopsForAHand = meta.story({
  play: async ({ canvasElement }) => {
    const { player, now, button } = open(canvasElement)
    player.roll()
    button.dispatchEvent(new Event('touchstart', { bubbles: true }))
    await expect(now().isPlaying).toBe(true)
    player.toggle()
    await expect(now().isPlaying).toBe(false)
    player.roll()
    window.dispatchEvent(new WheelEvent('wheel'))
    await expect(now().isPlaying).toBe(false)
    player.dispose()
  }
})

export const SeeksAndKeepsItsPlace = meta.story({
  play: async ({ canvasElement }) => {
    const { player, now, shown, track } = open(canvasElement)
    const share = () => window.scrollY / (track.offsetHeight - window.innerHeight)
    player.seek('cockpit')
    await waitFor(() => expect(shown()).toBe(timecode(73)), { timeout: 3000 })
    await expect(now().scene).toBe('cockpit')
    const before = share()
    track.style.height = `${FILM_SECONDS * PACE * 0.8}svh`
    await wait(1200)
    await expect(share()).toBeCloseTo(before, 3)
    await expect(shown()).toBe(timecode(73))
    player.seek('configurator')
    await waitFor(() => expect(now().hasHands).toBe(true), { timeout: 3000 })
    player.dispose()
  }
})
