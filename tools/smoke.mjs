// Pass a synthetic turntable video only. Never share real recordings or exports.
import { chromium } from 'playwright'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const [clip, out, quality = 'standard'] = process.argv.slice(2)
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1140, height: 840 }, offline: true })
  const network = [],
    errors = []
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) network.push(new URL(req.url()).origin)
  })
  page.on('pageerror', (err) => errors.push(err.message.slice(0, 200)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text().slice(0, 160))
  })
  await page.goto(pathToFileURL(resolve('dist/Korner-Face-Studio.html')).href)
  await page.screenshot({ path: join(out, 'studio-start.png') })
  await page
    .locator('#file')
    .setInputFiles({ name: 'invalid.mp4', mimeType: 'video/mp4', buffer: Buffer.from('bad') })
  await page.locator('#start').click()
  assert(!(await page.locator('#working').isVisible()))
  await page.locator('#consent').check()
  await page.locator('#start').click()
  await page.waitForSelector('.error')
  assert(!(await page.locator('#save').isVisible()))
  await page.reload()
  await page.locator('#' + quality).check()
  await page.locator('#file').setInputFiles(clip)
  await page.locator('#consent').check()
  await page.locator('#start').click()
  await page.waitForSelector('#ready:not([hidden]),.error', { timeout: 120000 })
  console.log(await page.locator('#status').textContent(), await page.locator('#info').textContent())
  assert(await page.locator('#ready').isVisible())
  await page.screenshot({ path: join(out, 'studio-result.png') })
  assert(
    (await page.locator('#info').textContent()).includes(quality === 'high' ? 'Yüksek kalite' : 'Standart'),
  )
  console.log('Auto style', await page.locator('#style').inputValue())
  const style = process.env.TEST_HAIR
  if (style) await page.locator('#style').selectOption(style)
  await page.screenshot({ path: join(out, 'studio-style.png') })
  const preset = page.waitForEvent('download')
  await page.locator('#preset').click()
  const file = join(out, 'synthetic.klook')
  await (await preset).saveAs(file)
  const previous = await page.locator('#beard').inputValue()
  await page.locator('#beard').press('ArrowLeft')
  await page.locator('#settings').setInputFiles(file)
  await page.getByText('Ayarlar açıldı.').waitFor()
  assert.equal(await page.locator('#beard').inputValue(), previous)
  const saved = page.waitForEvent('download')
  await page.locator('#save').click()
  await (await saved).saveAs(join(out, 'synthetic.kface'))
  const bytes = await (await import('node:fs/promises')).readFile(join(out, 'synthetic.kface'))
  assert.equal(bytes.length, quality === 'high' ? 9757511 : 2679623)
  assert.equal(bytes[5], 3)
  assert.equal(bytes[7], 0)
  assert.deepEqual([...bytes.slice(12, 16)], [0, 0, 0, 88])
  await page.locator('#style').selectOption('0')
  const second = page.waitForEvent('download')
  await page.locator('#save').click()
  const copy = await (await import('node:fs/promises')).readFile(await (await second).path())
  assert(bytes.equals(copy), 'Preview haircut affected exported face')
  await page.locator('#beard').press('ArrowLeft')
  await page.locator('#brow').press('ArrowRight')
  await page.locator('#turn').press('ArrowRight')
  await page.locator('#ready .reset').click()
  await page.waitForSelector('#form')
  assert(!(await page.locator('#save').isVisible()))
  assert.deepEqual(errors, [])
  assert.deepEqual(network, [])
  console.log('Offline export passed.')
} finally {
  await browser.close()
}
