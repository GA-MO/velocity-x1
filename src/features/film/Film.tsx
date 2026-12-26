import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Configurator, type Category, type Choice } from '../configurator'
import { cx } from '../../shared/lib/cx'
import { Captions } from './Captions'
import { Failure } from './Failure'
import { EndCard } from './EndCard'
import { Hud } from './Hud'
import { Leader } from './Leader'
import { Masthead } from './Masthead'
import type { Player } from './player'
import { ENDING, FILM_SECONDS, HOLD, PACE } from './scenes'
import { FIRST_FRAME } from './snapshot'
import { Storyboard } from './Storyboard'

type Phase =
  | { kind: 'loading'; share: number }
  | { kind: 'rolling' }
  | { kind: 'failed'; reason: 'network' | 'lost' }
  | { kind: 'boarded' }

export interface FilmProps {
  choice: Choice
  onChoose: (patch: Record<string, string>) => void
}

const TRACK = { height: `calc(${FILM_SECONDS * PACE + HOLD + ENDING}svh + 100lvh)` }
const TURN = 0.3

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Film(props: FilmProps) {
  const [take, setTake] = useState(1)
  return <Take key={take} {...props} onRetake={() => setTake(take + 1)} />
}

function Take({ choice, onChoose, onRetake }: FilmProps & { onRetake: () => void }) {
  const track = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const player = useRef<Player>(null)
  const first = useRef(choice)
  const [phase, setPhase] = useState<Phase>({ kind: 'loading', share: 0 })
  const [snapshot, setSnapshot] = useState(FIRST_FRAME)
  const [category, setCategory] = useState<Category>('paint')
  const [isStill] = useState(prefersStill)

  useEffect(() => {
    if (!track.current || !root.current || !screen.current) return
    const elements = { track: track.current, root: root.current }
    const canvas = document.createElement('canvas')
    canvas.className = 'block size-full'
    screen.current.append(canvas)
    let stop = () => {}
    let isOver = false
    canvas.addEventListener('webglcontextlost', () => {
      if (isOver) return
      isOver = true
      stop()
      setPhase({ kind: 'failed', reason: 'lost' })
    })

    const roll = async () => {
      if (
        !canvas.getContext('webgl2', {
          antialias: false,
          alpha: false,
          powerPreference: 'high-performance'
        })
      ) {
        setPhase({ kind: 'boarded' })
        return
      }
      const { shoot } = await import('./shoot')
      const next = await shoot({
        canvas,
        ...elements,
        still: isStill,
        choice: first.current,
        isOver: () => isOver,
        onProgress: (share) => {
          if (!isOver) setPhase({ kind: 'loading', share })
        },
        onChange: setSnapshot
      })
      if (!next) return
      player.current = next
      stop = () => {
        next.dispose()
        player.current = null
      }
      setPhase({ kind: 'rolling' })
    }
    roll().catch(() => {
      if (!isOver) setPhase({ kind: 'failed', reason: 'network' })
    })

    return () => {
      if (!isOver) stop()
      isOver = true
      canvas.remove()
    }
  }, [isStill])

  useEffect(() => {
    first.current = choice
    player.current?.choose(choice)
  }, [choice])

  const hand = useRef(0)
  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if (!isAtDesk) return
    hand.current = event.clientX
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    player.current?.drag((hand.current - event.clientX) * TURN)
    hand.current = event.clientX
  }

  const isRolling = phase.kind === 'rolling'
  const isAtDesk = isRolling && snapshot.hasHands && !snapshot.isOver

  if (phase.kind === 'boarded') return <Storyboard />

  return (
    <div ref={track} style={TRACK} className='relative'>
      <div ref={root} className='sticky top-0 h-lvh overflow-hidden bg-canvas text-fg select-none'>
        <div
          ref={screen}
          aria-hidden
          onPointerDown={grab}
          onPointerMove={drag}
          onLostPointerCapture={() => player.current?.release()}
          className={cx(
            'absolute inset-x-0 top-0 h-lvh short:h-dvh',
            isAtDesk && 'cursor-grab touch-pan-y active:cursor-grabbing'
          )}
        />
        <div data-live='glass' className='pointer-events-none absolute inset-x-0 top-0 h-glass'>
          <div className={cx(phase.kind === 'failed' && 'hidden')}>
            <Captions />
            <p
              data-live='cue'
              className='absolute inset-x-0 bottom-24 text-center font-display text-3xl font-black uppercase italic opacity-0 short:bottom-12'
            >
              Scroll to roll
            </p>
          </div>
          <Configurator
            choice={choice}
            category={category}
            isOpen={isAtDesk}
            onChoose={onChoose}
            onCategory={(next) => {
              setCategory(next)
              player.current?.look(next)
            }}
            onTurn={(degrees) => player.current?.turnTo(degrees)}
          />
          <EndCard
            choice={choice}
            isOpen={isRolling && snapshot.isOver}
            onAgain={() => player.current?.roll()}
          />
          <div
            inert={!isRolling}
            className={cx(
              'transition-opacity duration-700',
              isRolling ? 'opacity-100' : 'opacity-0'
            )}
          >
            <Masthead
              place={snapshot.isOver ? 'end' : snapshot.hasHands ? 'desk' : 'film'}
              isNamed={snapshot.isNamed}
              isSigned={snapshot.isSigned}
              onTop={() => player.current?.seek('opening')}
              onDesk={() => player.current?.seek('configurator')}
              onRoll={() => player.current?.roll()}
            />
            <div className={cx(snapshot.hasHands && 'short:hidden')}>
              <Hud
                scene={snapshot.scene}
                isPlaying={snapshot.isPlaying}
                canPlay={!isStill}
                onPlay={() => player.current?.toggle()}
                onSeek={(id) => player.current?.seek(id)}
              />
            </div>
          </div>
        </div>
        {phase.kind === 'failed' ? (
          <Failure
            reason={phase.reason}
            onRetry={phase.reason === 'network' ? () => window.location.reload() : onRetake}
          />
        ) : (
          <Leader share={phase.kind === 'loading' ? phase.share : 1} isOver={isRolling} />
        )}
      </div>
    </div>
  )
}
