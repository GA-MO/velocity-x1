import { useState } from 'react'
import { expect, fireEvent, fn, userEvent, within } from 'storybook/test'
import preview from '#storybook/preview'
import { choiceSchema, DEFAULT_CHOICE } from './choices'
import { Configurator, type Category, type ConfiguratorProps } from './Configurator'

function Desk(props: ConfiguratorProps) {
  const [choice, setChoice] = useState(props.choice)
  const [category, setCategory] = useState<Category>(props.category)
  return (
    <div className='relative h-svh'>
      <Configurator
        {...props}
        choice={choice}
        category={category}
        onChoose={(patch) => {
          props.onChoose(patch)
          setChoice(choiceSchema.parse({ ...choice, ...patch }))
        }}
        onCategory={(next) => {
          props.onCategory(next)
          setCategory(next)
        }}
      />
    </div>
  )
}

const meta = preview.meta({
  component: Configurator,
  render: (props) => <Desk {...props} />,
  args: {
    choice: DEFAULT_CHOICE,
    category: 'paint',
    isOpen: true,
    onChoose: fn(),
    onCategory: fn(),
    onTurn: fn()
  }
})

export const Paint = meta.story({
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('radio', { name: 'Gunmetal' }))
    await expect(args.onChoose).toHaveBeenLastCalledWith({ paint: 'gunmetal' })
    await expect(canvas.getByText('Gunmetal', { selector: 'p' })).toBeInTheDocument()
    await userEvent.hover(canvas.getByRole('radio', { name: 'Raw carbon' }))
    await expect(canvas.getByText('Raw carbon', { selector: 'p' })).toBeInTheDocument()
  }
})

export const Wheels = meta.story({
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: /Wheels/ }))
    await expect(args.onCategory).toHaveBeenLastCalledWith('wheels')
    await userEvent.click(canvas.getByRole('radio', { name: 'Aero disc' }))
    await expect(args.onChoose).toHaveBeenLastCalledWith({ wheels: 'disc' })
  }
})

export const Cabin = meta.story({ args: { category: 'cabin' } })

export const LampsAndSet = meta.story({
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('radio', { name: 'Off' }))
    await expect(args.onChoose).toHaveBeenLastCalledWith({ lamps: 'off' })
    await userEvent.click(canvas.getByRole('radio', { name: 'Salt flat' }))
    await expect(args.onChoose).toHaveBeenLastCalledWith({ set: 'salt' })
  }
})

export const TurnsAllTheWayRound = meta.story({
  play: async ({ args, canvasElement }) => {
    const dial = within(canvasElement).getByRole('slider', { name: 'Turn the car' })
    await fireEvent.change(dial, { target: { value: '355' } })
    await fireEvent.keyDown(dial, { key: 'ArrowRight' })
    await expect(args.onTurn).toHaveBeenLastCalledWith(0)
    await fireEvent.change(dial, { target: { value: '0' } })
    await fireEvent.keyDown(dial, { key: 'ArrowLeft' })
    await expect(args.onTurn).toHaveBeenLastCalledWith(355)
  }
})

export const Closed = meta.story({
  args: { isOpen: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('region', { name: 'Your cut' })).toHaveAttribute(
      'inert'
    )
  }
})
