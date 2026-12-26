import { useId, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { cx } from '../../shared/lib/cx'
import { filmUrl } from '../../shared/lib/filmUrl'
import { CABINS, PAINTS, SETS, WHEEL_SETS, type Choice } from './choices'

export type Category = 'paint' | 'wheels' | 'cabin'

const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'paint', label: 'Paint' },
  { id: 'wheels', label: 'Wheels' },
  { id: 'cabin', label: 'Cabin' }
]

const OPTIONS: Record<Category, Record<string, { name: string }>> = {
  paint: PAINTS,
  wheels: WHEEL_SETS,
  cabin: CABINS
}

export interface ConfiguratorProps {
  choice: Choice
  category: Category
  isOpen: boolean
  onChoose: (patch: Record<string, string>) => void
  onCategory: (category: Category) => void
  onTurn: (degrees: number) => void
}

export function Configurator({
  choice,
  category,
  isOpen,
  onChoose,
  onCategory,
  onTurn
}: ConfiguratorProps) {
  return (
    <section
      aria-label='Your cut'
      inert={!isOpen}
      className={cx(
        'pointer-events-none absolute inset-0 transition-opacity duration-500',
        isOpen ? 'opacity-100' : 'opacity-0'
      )}
    >
      <div className='absolute inset-x-gutter bottom-20 flex flex-col gap-4 lg:bottom-24 lg:flex-row lg:items-end lg:gap-10 xl:gap-14 short:bottom-2 short:gap-2'>
        <ul data-live='tabs' className='pointer-events-auto flex w-fit gap-6 lg:flex-col lg:gap-1'>
          {CATEGORIES.map(({ id, label }) => (
            <li key={id}>
              <button
                type='button'
                aria-pressed={id === category}
                onClick={() => onCategory(id)}
                className={cx(
                  'cursor-pointer font-display text-row font-black uppercase italic transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent',
                  id === category ? 'text-fg' : 'text-fg-subtle hover:text-fg'
                )}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
        <Blades
          key={category}
          name={category}
          options={OPTIONS[category]}
          value={choice[category]}
          onChoose={onChoose}
        />
        <div className='pointer-events-auto flex flex-wrap items-center gap-x-6 max-sm:justify-between sm:gap-x-8 lg:ml-auto lg:flex-col lg:items-end lg:gap-y-1'>
          <Turntable onTurn={onTurn} />
          <Segment
            name='lamps'
            legend='Headlights'
            value={choice.lamps}
            options={{ on: { name: 'Headlights on' }, off: { name: 'Off' } }}
            onChoose={onChoose}
          />
          <Segment name='set' legend='Set' value={choice.set} options={SETS} onChoose={onChoose} />
        </div>
      </div>
    </section>
  )
}

interface PickProps {
  name: string
  value: string
  options: Record<string, { name: string }>
  onChoose: (patch: Record<string, string>) => void
}

function Blades({ name, value, options, onChoose }: PickProps) {
  const group = useId()
  const [pointed, setPointed] = useState<string | null>(null)
  return (
    <fieldset className='pointer-events-auto'>
      <legend className='sr-only'>{name}</legend>
      <div className='flex h-20 items-end gap-2 pl-2 lg:h-28 lg:gap-3'>
        {Object.entries(options).map(([id, option]) => (
          <label
            key={id}
            onPointerEnter={({ pointerType }) => {
              if (pointerType === 'mouse') setPointed(option.name)
            }}
            onPointerLeave={() => setPointed(null)}
            className='group relative cursor-pointer'
          >
            <input
              type='radio'
              name={group}
              value={id}
              checked={id === value}
              onChange={() => onChoose({ [name]: id })}
              className='peer absolute inset-0 cursor-pointer opacity-0'
            />
            <span className='sr-only'>{option.name}</span>
            <span
              aria-hidden
              className='pointer-events-none block h-14 w-12 -skew-x-12 overflow-hidden bg-surface outline-offset-3 outline-accent transition-all duration-300 ease-out-expo group-hover:h-16 peer-checked:h-20 peer-focus-visible:outline-2 lg:h-20 lg:w-16 lg:group-hover:h-24 lg:peer-checked:h-28 xl:w-20'
            >
              <img
                src={filmUrl(`swatches/${name}-${id}.webp`)}
                alt=''
                width='192'
                height='256'
                className='absolute inset-0 size-full scale-140 skew-x-12 object-cover'
              />
            </span>
            <span
              aria-hidden
              className='absolute inset-x-0 -bottom-2 h-0.5 origin-left scale-x-0 -skew-x-12 bg-accent transition-transform duration-300 ease-out-expo peer-checked:scale-x-100'
            />
          </label>
        ))}
      </div>
      <p aria-hidden className='mt-4 text-base lg:text-lg'>
        {pointed ?? options[value]?.name}
      </p>
    </fieldset>
  )
}

function Segment({ name, legend, value, options, onChoose }: PickProps & { legend: string }) {
  const group = useId()
  return (
    <fieldset className='flex gap-5 text-base'>
      <legend className='sr-only'>{legend}</legend>
      {Object.entries(options).map(([id, option]) => (
        <label key={id} className='relative flex h-11 cursor-pointer items-center'>
          <input
            type='radio'
            name={group}
            value={id}
            checked={id === value}
            onChange={() => onChoose({ [name]: id })}
            className='peer absolute inset-0 cursor-pointer opacity-0'
          />
          <span className='text-fg-muted outline-offset-4 outline-accent transition-colors duration-200 peer-checked:text-fg peer-hover:text-fg peer-focus-visible:outline-2'>
            {option.name}
          </span>
          <span
            aria-hidden
            className='absolute inset-x-0 bottom-2 h-0.5 origin-left scale-x-0 -skew-x-12 bg-accent transition-transform duration-300 ease-out-expo peer-checked:scale-x-100'
          />
        </label>
      ))}
    </fieldset>
  )
}

const STEP = 5
const ENDS: Record<string, [from: number, to: number]> = {
  ArrowRight: [360 - STEP, 0],
  ArrowUp: [360 - STEP, 0],
  ArrowLeft: [0, 360 - STEP],
  ArrowDown: [0, 360 - STEP]
}

function Turntable({ onTurn }: { onTurn: (degrees: number) => void }) {
  const goRound = (event: KeyboardEvent<HTMLInputElement>) => {
    const [from, to] = ENDS[event.key] ?? []
    if (to === undefined || event.currentTarget.valueAsNumber !== from) return
    event.preventDefault()
    onTurn(to)
  }
  return (
    <label className='relative flex h-11 items-center gap-4 max-lg:w-full short:absolute short:w-auto short:opacity-0 short:focus-within:static short:focus-within:opacity-100'>
      <span className='text-base whitespace-nowrap'>Drag to turn</span>
      <span aria-hidden data-live='ruler' className='h-4 w-40 ruler max-lg:flex-1 xl:w-56' />
      <span
        aria-hidden
        data-live='heading'
        className='w-10 text-right text-base leading-none tabular-nums'
      >
        035°
      </span>
      <input
        type='range'
        min='0'
        max='359'
        step={STEP}
        defaultValue='35'
        aria-label='Turn the car'
        aria-valuetext='35 degrees'
        data-live='dial'
        onKeyDown={goRound}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onTurn(event.target.valueAsNumber)}
        className='peer absolute inset-0 w-full cursor-ew-resize opacity-0'
      />
      <span
        aria-hidden
        className='pointer-events-none absolute inset-0 outline-offset-4 outline-accent peer-focus-visible:outline-2'
      />
    </label>
  )
}
