import { useState } from 'react'
import { headlightsOnScreen } from './opening'

export interface LeaderProps {
  share: number
  isOver: boolean
}

export function Leader({ share, isOver }: LeaderProps) {
  const [aspect, setAspect] = useState(16 / 9)
  const measure = (picture: SVGSVGElement) => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setAspect(entry.contentRect.width / entry.contentRect.height)
    })
    observer.observe(picture)
    return () => observer.disconnect()
  }

  return (
    <>
      <svg
        ref={measure}
        aria-hidden
        data-live='guide'
        stroke='currentColor'
        strokeWidth='1.5'
        className='pointer-events-none absolute inset-x-0 top-0 h-lvh w-full short:h-dvh'
      >
        {headlightsOnScreen(aspect).map(({ id, from, to }) => (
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
      {!isOver && (
        <output className='absolute inset-x-0 top-0 flex h-glass items-end px-gutter pb-6 text-sm text-fg-muted tabular-nums'>
          Loading the car
          <span aria-hidden>, {Math.round(share * 100)}%</span>
        </output>
      )}
    </>
  )
}
