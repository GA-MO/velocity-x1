import { expect, within } from 'storybook/test'
import preview from '#storybook/preview'
import { Storyboard } from './Storyboard'

const meta = preview.meta({ component: Storyboard })

export const WithoutWebGL = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toHaveTextContent('WebGL 2')
    await expect(canvas.getAllByRole('img')).toHaveLength(13)
  }
})
