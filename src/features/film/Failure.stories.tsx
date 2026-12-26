import { expect, fn, userEvent, within } from 'storybook/test'
import preview from '#storybook/preview'
import { Failure } from './Failure'

const meta = preview.meta({
  component: Failure,
  render: (props) => (
    <div className='relative h-svh'>
      <Failure {...props} />
    </div>
  ),
  args: { reason: 'network', onRetry: fn() }
})

export const BrokenDownload = meta.story({
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Try again' }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  }
})

export const PictureLost = meta.story({ args: { reason: 'lost' } })
