import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { buffer } from 'node:stream/consumers'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const PUBLIC = path.join(import.meta.dirname, '../../public')
const PORT = 4190

for (const folder of ['stills', 'swatches'])
  mkdirSync(path.join(PUBLIC, 'film', folder), { recursive: true })

const server = await createServer({
  cacheDir: path.join(import.meta.dirname, '../../node_modules/.vite-darkroom'),
  server: { port: PORT, strictPort: true, hmr: false, watch: null },
  plugins: [
    {
      name: 'save-photos',
      configureServer: ({ middlewares }) => {
        middlewares.use('/save', (request, response) => {
          void buffer(request).then((photo) => {
            const file = request.url ?? ''
            writeFileSync(path.join(PUBLIC, file), photo)
            console.log(file, `${Math.round(photo.length / 1024)} kB`)
            response.end()
          })
        })
      }
    }
  ]
})
await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist']
})
const page = await browser.newPage()
await page.goto(`http://localhost:${PORT}/scripts/darkroom/index.html`)
await page.waitForFunction("document.title !== 'Darkroom'", null, { timeout: 180_000 })
const result = await page.title()
await browser.close()
await server.close()
if (result !== 'done') throw new Error(result)
