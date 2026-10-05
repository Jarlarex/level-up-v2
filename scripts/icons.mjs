// Renders public/favicon.svg into the PNG icons the web app manifest needs: node scripts/icons.mjs
import { chromium } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url), 'utf8')
const out = new URL('../public/icons/', import.meta.url)
await mkdir(out, { recursive: true })

// Maskable icons are cropped to a circle by some launchers, so the art sits in the inner 80%
// on a full-bleed background.
const maskable = (size) => `
  <div style="width:${size}px;height:${size}px;background:#121413;display:grid;place-items:center">
    <div style="width:${size * 0.8}px;height:${size * 0.8}px">${svg.replace('rx="112"', 'rx="0"')}</div>
  </div>`
const plain = (size) => `<div style="width:${size}px;height:${size}px">${svg}</div>`

const jobs = [
  ['icon-192.png', 192, plain],
  ['icon-512.png', 512, plain],
  ['maskable-512.png', 512, maskable],
  // iOS adds its own rounding and ignores transparency, so give it a square, full-bleed icon.
  ['apple-touch-icon.png', 180, (s) => maskable(s).replace('0.8', '0.9')],
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, size, html] of jobs) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<style>*{margin:0}svg{width:100%;height:100%;display:block}body{background:transparent}</style>${html(size)}`,
  )
  await page.screenshot({ path: new URL(name, out).pathname.replace(/^\/([A-Z]:)/, '$1'), omitBackground: true })
  console.log('wrote', name)
}
await browser.close()
