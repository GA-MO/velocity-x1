import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { buttonClass } from '../shared/ui/Button/Button'

export const Route = createRootRoute({ component: Outlet, notFoundComponent: NotFound })

function NotFound() {
  return (
    <main className='flex min-h-svh flex-col items-start justify-end gap-5 px-gutter pb-20'>
      <h1 className='font-display text-headline font-black uppercase italic'>Wrong turn</h1>
      <p className='text-lg text-fg-muted'>
        There is no page here. The link may be old or mistyped.
      </p>
      <Link to='/' className={buttonClass}>
        Back to the X1
      </Link>
    </main>
  )
}
