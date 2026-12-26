import '@fontsource-variable/sofia-sans-extra-condensed/wght-italic.css'
import '@fontsource-variable/sofia-sans/wght.css'
import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import { definePreview } from '@storybook/react-vite'
import '../src/styles.css'

export default definePreview({
  addons: [addonDocs(), addonA11y()],
  parameters: { layout: 'fullscreen', a11y: { test: 'error' } }
})
