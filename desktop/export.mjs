// Test only the CI-generated editor, with networking disabled.
import { chromium } from 'playwright'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
const dir = process.argv[2]
const browser = await chromium.launch({ channel: process.env.BROWSER || undefined, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ offline: true })
  const errors = []
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push('external request') })
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(180000)
  await page.goto(pathToFileURL(join(dir, 'Korner.html')).href)
  await page.waitForFunction(() => window.face3d?.test.ready)
  if (!(await page.locator('#korner').evaluate(panel => panel.open)))
    await page.locator('#korner summary').click()
  const pending = page.waitForEvent('download')
  await page.locator('#aktar').click()
  const output = join(dir, 'synthetic.kface')
  await (await pending).saveAs(output)
  const data = await readFile(output)
  assert.equal(data.length, 9757511)
  assert.equal(data.subarray(0, 5).toString(), 'KFACE')
  assert.deepEqual([...data.subarray(5, 8)], [3, 1, 0])
  assert.deepEqual(data.subarray(-32), createHash('sha256').update(data.subarray(0, -32)).digest())
  assert.deepEqual(errors, [])
  console.log('Offline KFACE3 export passed.')
} finally { await browser.close() }
