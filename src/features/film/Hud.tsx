import { cx } from '../../shared/lib/cx'
import { SCENES, type SceneId } from './scenes'

export interface HudProps {
  scene: SceneId
  isPlaying: boolean
  canPlay: boolean
  onPlay: () => void
  onSeek: (id: SceneId) => void
}

export function Hud({ scene, isPlaying, canPlay, onPlay, onSeek }: HudProps) {
  return (
    <div className='pointer-events-auto absolute inset-x-0 bottom-0 flex items-end gap-5 px-gutter pb-3 lg:gap-8 lg:pb-5'>
      {canPlay && (
        <button
          type='button'
          onClick={onPlay}
          className='group flex h-11 shrink-0 cursor-pointer items-center gap-3 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent'
        >
          <span className='sr-only'>{isPlaying ? 'Pause the film' : 'Play the film'}</span>
          <PlayIcon isPlaying={isPlaying} />
          <span
            aria-hidden
            data-live='timecode'
            className='w-16 text-left text-fg-muted max-lg:hidden'
          >
            00:00:00
          </span>
        </button>
      )}
      <nav aria-label='Scenes' className='flex min-w-0 flex-1 gap-1.5 lg:gap-2'>
        {SCENES.map(({ id, number, name }) => (
          <button
            key={id}
            type='button'
            aria-current={id === scene ? 'step' : undefined}
            onClick={() => onSeek(id)}
            className='group relative h-11 min-w-0 flex-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
          >
            <span
              className={cx(
                'absolute bottom-7 left-0 text-left text-sm whitespace-nowrap transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 max-lg:sr-only',
                id === scene ? 'opacity-100' : 'opacity-0'
              )}
            >
              <span className='mr-2 text-fg-muted tabular-nums'>{number} </span>
              {name}
            </span>
            <span className='absolute inset-x-0 bottom-4 h-0.5 -skew-x-12 overflow-hidden bg-border transition-transform duration-200 group-hover:scale-y-300'>
              <span data-live='sector' className='absolute inset-0 fill-sector bg-fg' />
            </span>
          </button>
        ))}
      </nav>
      <p
        aria-hidden
        className='flex h-11 shrink-0 items-center gap-5 text-sm text-fg-muted tabular-nums max-xl:hidden'
      >
        <span>
          <span data-live='lens'>35</span> mm lens
        </span>
        <span>
          Camera <span data-live='height'>0.60</span> m up
        </span>
      </p>
    </div>
  )
}

function PlayIcon({ isPlaying }: { isPlaying: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox='0 0 16 16'
      className='size-4 fill-fg transition-colors duration-200 group-hover:fill-accent'
    >
      <path d={isPlaying ? 'M4 2h3L5 14H2zM11 2h3l-2 12H9z' : 'M4 1.5 14.5 8 2 14.5z'} />
    </svg>
  )
}
