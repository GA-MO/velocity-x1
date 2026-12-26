import preview from '#storybook/preview'
import { Mark } from './Mark'

const meta = preview.meta({ component: Mark, args: { className: 'm-gutter h-16' } })

export const Default = meta.story()

export const Small = meta.story({ args: { className: 'm-gutter h-5' } })
