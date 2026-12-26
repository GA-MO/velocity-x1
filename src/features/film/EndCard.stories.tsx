import { expect, fn, userEvent, within } from 'storybook/test'
import preview from '#storybook/preview'
import { DEFAULT_CHOICE } from '../configurator'
import { EndCard } from './EndCard'

const meta = preview.meta({
  component: EndCard,
  render: (props) => (
    <div className='relative h-svh'>
      <EndCard {...props} />
    </div>
  ),
  args: { choice: DEFAULT_CHOICE, isOpen: true, onAgain: fn() }
})

export const Open = meta.story({
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/Racing orange, turbine wheels/)).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Watch it again' }))
    await expect(args.onAgain).toHaveBeenCalledOnce()
  }
})

export const AnotherCar = meta.story({
  args: { choice: { ...DEFAULT_CHOICE, paint: 'white', wheels: 'disc', cabin: 'knit' } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Warm white, aero disc wheels, gunmetal knit inside.')
    ).toBeInTheDocument()
  }
})

export const Closed = meta.story({
  args: { isOpen: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('region', { name: 'The end' })).toHaveAttribute(
      'inert'
    )
  }
})
