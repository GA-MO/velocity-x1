import { Button } from '../../shared/ui/Button/Button'

const REASONS = {
  network: {
    title: 'The car did not make it',
    body: 'The model stopped halfway through the download. Check the connection and try again.'
  },
  lost: {
    title: 'The picture dropped out',
    body: 'The graphics card let go of the scene, usually because the machine ran out of memory. Load it again to carry on.'
  }
}

export interface FailureProps {
  reason: keyof typeof REASONS
  onRetry: () => void
}

export function Failure({ reason, onRetry }: FailureProps) {
  const { title, body } = REASONS[reason]
  return (
    <div
      role='alert'
      className='absolute inset-x-0 top-0 flex h-glass flex-col justify-end gap-5 px-gutter pb-20 short:pb-6'
    >
      <p className='max-w-3xl font-display text-headline font-black text-balance uppercase italic'>
        {title}
      </p>
      <p className='max-w-md text-lg leading-snug text-fg-muted'>{body}</p>
      <Button onClick={onRetry} className='self-start'>
        Try again
      </Button>
    </div>
  )
}
