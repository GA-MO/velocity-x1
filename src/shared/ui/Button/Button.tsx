import type { ComponentProps } from 'react'
import { cx } from '../../lib/cx'

export const buttonClass =
  'pointer-events-auto flex h-11 cursor-pointer items-center bg-accent px-6 text-base font-semibold text-accent-fg transition-colors duration-200 clip-slant hover:bg-paper focus-visible:bg-paper focus-visible:outline-none'

export function Button({ className, ...props }: ComponentProps<'button'>) {
  return <button type='button' className={cx(buttonClass, className)} {...props} />
}
