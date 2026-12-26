import preview from '#storybook/preview'
import { Button } from './Button'

const meta = preview.meta({
  component: Button,
  args: { className: 'm-gutter', children: 'Make it yours' }
})

export const Default = meta.story()

export const LongText = meta.story({
  args: { children: 'Watch the whole film again from the first frame in this car' }
})
