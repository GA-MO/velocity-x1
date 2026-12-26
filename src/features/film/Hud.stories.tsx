import { expect, fn, userEvent, within } from 'storybook/test'
import preview from '#storybook/preview'
import { Hud } from './Hud'

const meta = preview.meta({
  component: Hud,
  render: (props) => (
    <div className='relative h-svh'>
      <Hud {...props} />
    </div>
  ),
  args: { scene: 'battery', isPlaying: false, canPlay: true, onPlay: fn(), onSeek: fn() }
})

export const Paused = meta.story({
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: /Play the film/ }))
    await expect(args.onPlay).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole('button', { name: /Cockpit/ }))
    await expect(args.onSeek).toHaveBeenLastCalledWith('cockpit')
    await expect(canvas.getByRole('button', { current: 'step' })).toHaveTextContent('Battery')
  }
})

export const Playing = meta.story({ args: { isPlaying: true } })

export const ReducedMotion = meta.story({
  args: { canPlay: false },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole('button', { name: /film/ })
    ).not.toBeInTheDocument()
  }
})
