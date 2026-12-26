import { expect, fn, userEvent, within } from 'storybook/test'
import preview from '#storybook/preview'
import { Masthead } from './Masthead'

const meta = preview.meta({
  component: Masthead,
  render: (props) => (
    <div className='relative h-svh'>
      <Masthead {...props} />
    </div>
  ),
  args: {
    place: 'film',
    isNamed: true,
    isSigned: true,
    onTop: fn(),
    onDesk: fn(),
    onRoll: fn()
  }
})

export const DuringTheFilm = meta.story({
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Make it yours' }))
    await expect(args.onDesk).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole('button', { name: /back to the first frame/ }))
    await expect(args.onTop).toHaveBeenCalledOnce()
  }
})

export const AtTheDesk = meta.story({
  args: { place: 'desk' },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Watch it in your car' })
    )
    await expect(args.onRoll).toHaveBeenCalledOnce()
  }
})

export const AtTheEnd = meta.story({
  args: { place: 'end' },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Change the car' }))
    await expect(args.onDesk).toHaveBeenCalledOnce()
  }
})
