import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { Choice } from '../configurator'
import { createStageState, type Stage } from '../stage'
import { CUES } from './cues'
import { createDesk, takeOver, type View } from './desk'
import { hangSigns, lift } from './hang'
import { isTall, pointCamera } from './path'
import { createQuality, startingRatio } from './quality'
import { measureRoom } from './room'
import {
  ENDING,
  FILM_SECONDS,
  HOLD,
  landingOf,
  PACE,
  PLAY_RATE,
  sceneAt,
  SCENES,
  STILLS,
  type SceneId
} from './scenes'
import { buildFilm } from './script'
import { aimCamera } from './shots'
import { FIRST_FRAME, type PlayerSnapshot } from './snapshot'
import { pad, timecode } from './timecode'
import { OPEN, SHUT_LEFT, SHUT_RIGHT } from './wipe'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })

const HANDS_ON = FILM_SECONDS - 0.9
const LENGTH = FILM_SECONDS * PACE + HOLD + ENDING
const ROLLING = (FILM_SECONDS * PACE) / LENGTH
const DESK = ROLLING + (0.5 * HOLD) / LENGTH
const CURTAIN = ROLLING + HOLD / LENGTH

export interface PlayerOptions {
  stage: Stage
  root: HTMLElement
  track: HTMLElement
  still: boolean
  choice: Choice
  onChange: (snapshot: PlayerSnapshot) => void
}

function write(elements: NodeListOf<HTMLElement>, text: string) {
  for (const element of elements) if (element.textContent !== text) element.textContent = text
}

function turnDial(dial: HTMLInputElement | null, degrees: number) {
  if (!dial) return
  const value = String((Math.round(degrees / 5) * 5) % 360)
  const spoken = `${value} degrees`
  if (dial.value !== value) dial.value = value
  if (dial.getAttribute('aria-valuetext') !== spoken) dial.setAttribute('aria-valuetext', spoken)
}

export function createPlayer({ stage, root, track, still, choice, onChange }: PlayerOptions) {
  const state = createStageState()
  const live = createStageState()
  const { canvas } = stage
  const glass = root.querySelector("[data-live='glass']") ?? canvas
  const tabs = root.querySelector("[data-live='tabs']")
  const measure = () =>
    measureRoom(
      { width: canvas.clientWidth, height: canvas.clientHeight, glass: glass.clientHeight },
      tabs?.getBoundingClientRect().right ?? 0
    )
  const room = measure()
  const film = buildFilm(state)
  const desk = createDesk(stage, choice, still)
  const intro = { boot: 0, fade: 0 }
  const find = (name: string) => root.querySelectorAll<HTMLElement>(`[data-live='${name}']`)
  const slots = {
    timecode: find('timecode'),
    lens: find('lens'),
    height: find('height'),
    heading: find('heading'),
    sectors: find('sector'),
    cue: find('cue'),
    guide: find('guide'),
    ruler: find('ruler')
  }
  const dial = root.querySelector<HTMLInputElement>("[data-live='dial']")

  for (const { id, from, to } of CUES) {
    const element = root.querySelector(`[data-caption='${id}']`)
    if (!element) continue
    film.fromTo(
      element,
      { clipPath: SHUT_LEFT, x: -36, visibility: 'visible' },
      { clipPath: OPEN, x: 0, duration: 0.9, ease: 'power3.out', immediateRender: false },
      from
    )
    film.fromTo(
      element,
      { clipPath: OPEN, x: 0 },
      { clipPath: SHUT_RIGHT, x: 28, duration: 0.6, ease: 'power2.in', immediateRender: false },
      to - 0.6
    )
  }

  let snapshot = FIRST_FRAME
  const publish = (patch: Partial<PlayerSnapshot>) => {
    const next = { ...snapshot, ...patch }
    if (JSON.stringify(next) === JSON.stringify(snapshot)) return
    snapshot = next
    onChange(next)
  }

  const top = () => track.getBoundingClientRect().top + window.scrollY
  const travel = () => track.offsetHeight - root.offsetHeight
  const stretch = () => travel() * ROLLING
  const scrollFor = (time: number) => {
    if (time >= FILM_SECONDS) return top() + travel() * DESK
    const share = still
      ? (STILLS.findIndex((at) => at >= time) + 0.5) / STILLS.length
      : time / FILM_SECONDS
    return top() + share * stretch()
  }

  let shown = -1
  let cut: gsap.core.Timeline | null = null
  const blink = (swap: () => void) => {
    cut?.kill()
    cut = gsap
      .timeline()
      .to(intro, { fade: 0, duration: 0.18, ease: 'power1.in' })
      .call(swap)
      .to(intro, { fade: 1, duration: 0.42, ease: 'power1.out' })
  }

  const trigger = ScrollTrigger.create({
    trigger: track,
    start: 'top top',
    end: () => `+=${stretch()}`,
    invalidateOnRefresh: true,
    ...(still
      ? {
          onUpdate: ({ progress }: ScrollTrigger) => {
            const next = Math.min(STILLS.length - 1, Math.floor(progress * STILLS.length))
            if (next === shown) return
            shown = next
            blink(() => {
              film.time(STILLS[next] ?? 0)
            })
          }
        }
      : { animation: film, scrub: 0.7 })
  })
  if (still) {
    shown = Math.min(STILLS.length - 1, Math.floor(trigger.progress * STILLS.length))
    film.time(STILLS[shown] ?? 0)
  }

  let playing: gsap.core.Tween | null = null
  function pause() {
    playing?.kill()
    playing = null
    publish({ isPlaying: false })
  }
  function play() {
    if (still) return
    const isAgain = snapshot.hasHands
    if (isAgain) seek(0)
    const head = { at: isAgain ? 0 : film.time() }
    playing = gsap.to(head, {
      at: FILM_SECONDS,
      duration: (FILM_SECONDS - head.at) / PLAY_RATE,
      delay: isAgain ? 0.5 : 0,
      ease: 'none',
      onUpdate: () => window.scrollTo(0, scrollFor(head.at)),
      onComplete: pause
    })
    publish({ isPlaying: true })
  }

  function seek(time: number) {
    pause()
    if (still) {
      window.scrollTo({ top: scrollFor(time), behavior: 'instant' })
      return
    }
    blink(() => {
      window.scrollTo({ top: scrollFor(time), behavior: 'instant' })
      ScrollTrigger.update()
      trigger.getTween().progress(1)
      film.time(time)
    })
  }

  let quality: ReturnType<typeof createQuality> | null = null
  const observer = new ResizeObserver(([entry]) => {
    if (!entry) return
    const { width, height } = entry.contentRect
    Object.assign(room, measure())
    stage.setTall(isTall(room.aspect))
    stage.resize(width, height, room.matte)
    hangSigns(stage, room.aspect)
    const best = stage.sharpest()
    if (still) stage.setSharpness(best)
    else quality = createQuality(startingRatio(width, height), best)
  })
  observer.observe(canvas)

  const place = { travel: travel(), share: 0 }
  function keepPlace() {
    const length = travel()
    if (length !== place.travel) {
      window.scrollTo({ top: top() + place.share * length, behavior: 'instant' })
      place.travel = length
      ScrollTrigger.refresh()
    }
    place.share = (window.scrollY - top()) / length
  }

  let view: View = 'paint'
  const look = (next: View) => (still ? blink(() => desk.look(next)) : desk.look(next))

  let hands = 0
  function tick(_: number, milliseconds: number) {
    keepPlace()
    const delta = Math.min(milliseconds, 60) / 1000
    const time = film.time()
    const goal = time > HANDS_ON ? 1 : 0
    hands += (goal - hands) * (still ? 1 : 1 - Math.exp(-delta * 4.2))
    if (Math.abs(goal - hands) < 0.002) hands = goal
    const isOver = goal === 1 && place.share > CURTAIN
    if (isOver !== snapshot.isOver) look(isOver ? 'curtain' : view)
    desk.step(delta)

    const { camera, scrims, ...rest } = state
    Object.assign(live, rest, { scrims: live.scrims })
    Object.assign(live.scrims, scrims)
    aimCamera(camera, time, room.aspect)
    if (hands > 0) {
      pointCamera(live.camera, desk.shot(room), room.aspect)
      takeOver(live, desk, room, hands)
      for (const key of ['x', 'y', 'z', 'tx', 'ty', 'tz', 'fov', 'roll', 'shiftX'] as const)
        live.camera[key] = camera[key] + (live.camera[key] - camera[key]) * hands
      live.camera.shake = 0
      live.camera.shiftY = desk.lift(room) * hands
    } else Object.assign(live.camera, camera)
    if (isTall(room.aspect)) live.camera.shiftY += (1 - hands) * lift(live.scrims.low)
    live.boot = state.boot * intro.boot
    live.whirl = desk.live.whirl
    if (still) {
      live.speed = 0
      live.camera.shake = 0
    }
    if (quality) stage.setSharpness(quality(milliseconds))
    stage.frame(live, still ? 0 : delta, intro.fade)

    const ink = live.daylight > 0.45 ? 'dark' : 'light'
    if (root.dataset['ink'] !== ink) root.dataset['ink'] = ink
    write(slots.timecode, timecode(time))
    write(slots.lens, String(Math.round(12 / Math.tan((live.camera.fov * Math.PI) / 360))))
    write(slots.height, live.camera.y.toFixed(2))
    slots.sectors.forEach((element, i) => {
      const from = SCENES[i]?.from ?? 0
      const until = SCENES[i + 1]?.from ?? FILM_SECONDS
      element.style.setProperty(
        '--fill',
        String(Math.max(0, Math.min(1, (time - from) / (until - from))))
      )
    })
    for (const element of slots.guide)
      element.style.opacity = String(intro.boot < 1 ? Math.max(0, 1 - time * 3) : 0)
    for (const element of slots.cue)
      element.style.opacity = String(Math.max(0, 1 - time / 1.2) * intro.boot)
    if (hands > 0) {
      const heading = desk.heading()
      write(slots.heading, `${pad(heading, 3)}°`)
      turnDial(dial, desk.dial())
      for (const element of slots.ruler) element.style.setProperty('--ruler', `${-heading * 4}px`)
    }
    publish({
      scene: sceneAt(time).id,
      hasHands: goal === 1,
      isNamed: time > 8.4,
      isSigned: time > 12.4,
      isOver
    })
  }
  gsap.ticker.add(tick)

  const stop = (event: Event) => {
    if (!playing) return
    const isPress = event.type === 'touchstart' || event.type === 'keydown'
    if (isPress && event.target instanceof Element && event.target.closest('button')) return
    if (event instanceof KeyboardEvent && ['Tab', 'Shift'].includes(event.key)) return
    pause()
  }
  const listening = new AbortController()
  for (const name of ['wheel', 'touchstart', 'touchmove', 'keydown'] as const)
    window.addEventListener(name, stop, { passive: true, signal: listening.signal })

  const wake = still ? 0.01 : 1
  gsap.to(intro, { boot: 1, duration: 1.5 * wake, ease: 'power2.inOut', delay: 0.15 })
  gsap.to(intro, { fade: 1, duration: 1.1 * wake, ease: 'power1.in' })

  return {
    seek: (id: SceneId) => {
      const scene = SCENES.find((s) => s.id === id)
      if (scene) seek(landingOf(scene))
    },
    toggle: () => (playing ? pause() : play()),
    roll: () => (still ? seek(0) : play()),
    choose: desk.choose,
    look: (next: View) => {
      view = next
      look(next)
    },
    drag: desk.drag,
    release: desk.release,
    turnTo: desk.turnTo,
    dispose: () => {
      pause()
      cut?.kill()
      desk.dispose()
      listening.abort()
      gsap.ticker.remove(tick)
      observer.disconnect()
      trigger.kill()
      film.kill()
      gsap.killTweensOf(intro)
    }
  }
}

export type Player = ReturnType<typeof createPlayer>
