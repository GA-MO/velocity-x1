const BLADES = ['M2 3 48 28', 'M2 57 48 32', 'M118 3 72 28', 'M118 57 72 32']

export function Mark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox='0 0 120 60' className={className} fill='none' stroke='currentColor'>
      {BLADES.map((d) => (
        <path key={d} d={d} strokeWidth='6' />
      ))}
    </svg>
  )
}
