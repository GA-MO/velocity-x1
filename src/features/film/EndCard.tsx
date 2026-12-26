import { useEffect, useState } from 'react'
import { cx } from '../../shared/lib/cx'
import { DISCLAIMER } from '../../shared/lib/disclaimer'
import { Button } from '../../shared/ui/Button/Button'
import { CABINS, PAINTS, WHEEL_SETS, type Choice } from '../configurator'

export interface EndCardProps {
  choice: Choice
  isOpen: boolean
  onAgain: () => void
}

export function EndCard({ choice, isOpen, onAgain }: EndCardProps) {
  const { name: paint } = PAINTS[choice.paint]
  const wheels = WHEEL_SETS[choice.wheels].name.toLowerCase()
  const cabin = CABINS[choice.cabin].name.toLowerCase()
  return (
    <section
      aria-label='The end'
      inert={!isOpen}
      className={cx(
        'absolute inset-x-gutter bottom-20 transition-opacity duration-700 lg:bottom-24 short:bottom-14',
        isOpen ? 'opacity-100 delay-500' : 'opacity-0'
      )}
    >
      <h2 className='font-display text-headline font-black uppercase italic'>
        Cut. That’s the one.
      </h2>
      <p className='mt-4 max-w-xl text-xl leading-snug text-pretty lg:text-2xl short:max-w-xs'>
        {paint}, {wheels} wheels, {cabin} inside.
      </p>
      <div className='mt-6 flex flex-wrap gap-4'>
        <Button onClick={onAgain}>Watch it again</Button>
        <CopyLink />
      </div>
      <p className='mt-6 max-w-md text-sm text-fg-muted short:max-w-xs'>{DISCLAIMER}</p>
    </section>
  )
}

const LABELS = {
  ready: 'Copy my car',
  copied: 'Link copied',
  refused: 'Copy the address above'
}

function CopyLink() {
  const [state, setState] = useState<keyof typeof LABELS>('ready')

  useEffect(() => {
    if (state === 'ready') return
    const timer = setTimeout(() => setState('ready'), 2600)
    return () => clearTimeout(timer)
  }, [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setState('copied')
    } catch {
      setState('refused')
    }
  }

  return (
    <button
      type='button'
      onClick={() => void copy()}
      className='pointer-events-auto relative flex h-11 cursor-pointer items-center px-2 text-base font-semibold underline decoration-accent decoration-2 underline-offset-8 transition-colors duration-200 hover:text-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
    >
      <span aria-live='polite'>{LABELS[state]}</span>
    </button>
  )
}
