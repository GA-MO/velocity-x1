import { useEffect, useRef, useState } from 'react'
import { headlightsOnScreen } from './opening'
import { matteFor } from './room'

export interface LeaderProps {
  share: number
  isOver: boolean
}

export function Leader({ share, isOver }: LeaderProps) {
  const glass = useRef<HTMLDivElement>(null)
  const picture = useRef<SVGSVGElement>(null)
  const [screen, setScreen] = useState({ width: 1600, height: 900, glass: 900 })

  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (!glass.current || !picture.current) return
      const { width, height } = picture.current.getBoundingClientRect()
      setScreen({ width, height, glass: glass.current.clientHeight })
    })
    if (glass.current) observer.observe(glass.current)
    return () => observer.disconnect()
  }, [])

  const matte = matteFor(screen)

  return (
    <div ref={glass} className='pointer-events-none absolute inset-x-0 top-0 h-glass'>
      <svg
        ref={picture}
        aria-hidden
        data-live='guide'
        stroke='currentColor'
        strokeWidth='1.5'
        className='absolute inset-x-0 top-0 h-lvh w-full short:h-dvh'
      >
        <svg y={matte.top} height={matte.height} overflow='visible'>
          {headlightsOnScreen(screen.width / matte.height).map(({ id, from, to }) => (
            <line
              key={id}
              x1={`${from.x}%`}
              y1={`${from.y}%`}
              x2={`${to.x}%`}
              y2={`${to.y}%`}
              pathLength='100'
              strokeDasharray={`${share * 100} 100`}
              className='transition-all duration-200 ease-out'
            />
          ))}
        </svg>
      </svg>
      {!isOver && (
        <output className='absolute inset-0 flex items-end px-gutter pb-6 text-sm text-fg-muted tabular-nums'>
          Loading the car
          <span aria-hidden>, {Math.round(share * 100)}%</span>
        </output>
      )}
    </div>
  )
}
