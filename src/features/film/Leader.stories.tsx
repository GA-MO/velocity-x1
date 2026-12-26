import { expect, within } from 'storybook/test'
import preview from '#storybook/preview'
import { Leader } from './Leader'

const meta = preview.meta({
  component: Leader,
  render: (props) => (
    <div className='relative h-svh'>
      <Leader {...props} />
    </div>
  ),
  args: { share: 0.42, isOver: false }
})

export const Loading = meta.story({
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('42%')
  }
})

export const Ready = meta.story({
  args: { share: 1, isOver: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('status')).toBeNull()
  }
})
