import { cx } from '../../shared/lib/cx'
import { Button } from '../../shared/ui/Button/Button'
import { Mark } from '../../shared/ui/Mark/Mark'

const ACTIONS = {
  film: 'Make it yours',
  desk: 'Watch it in your car',
  end: 'Change the car'
}

export interface MastheadProps {
  place: keyof typeof ACTIONS
  isNamed: boolean
  isSigned: boolean
  onTop: () => void
  onDesk: () => void
  onRoll: () => void
}

export function Masthead({ place, isNamed, isSigned, onTop, onDesk, onRoll }: MastheadProps) {
  return (
    <header className='absolute inset-x-0 top-0 flex h-16 items-center justify-between px-gutter lg:h-20'>
      <button
        type='button'
        onClick={onTop}
        inert={!isSigned}
        className={cx(
          'pointer-events-auto flex h-11 cursor-pointer items-center gap-1.5 transition-opacity duration-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent',
          isSigned ? 'opacity-100' : 'opacity-0'
        )}
      >
        <span className='sr-only'>Velocity X</span>
        <Mark className='h-5' />
        <span className='font-display text-3xl leading-none font-black italic'>1</span>
        <span className='sr-only'>, back to the first frame</span>
      </button>
      <Button
        inert={!isNamed}
        onClick={place === 'desk' ? onRoll : onDesk}
        className={cx('transition-all duration-500', !isNamed && 'opacity-0')}
      >
        {ACTIONS[place]}
      </Button>
    </header>
  )
}
