import { chromium, webkit } from '../.codex/node_modules/playwright/index.mjs'
import { preview } from 'vite'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('review', { recursive: true })
const secret = readFileSync('private/access.txt', 'utf8')
const useWebkit = process.argv.includes('--webkit')
const port = useWebkit ? 4192 : 4191
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = useWebkit
  ? await webkit.launch()
  : await chromium.launch({ channel: 'msedge', headless: true })
const url = 'http://127.0.0.1:' + port + '/'
const errors = []
try {
  for (const [width, height, touch] of useWebkit
    ? [[393, 852, false]]
    : [
        [1366, 850, false],
        [390, 844, true],
      ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch || useWebkit,
      deviceScaleFactor: touch ? 2 : 1,
    })
    await p.route('**/*', (r) =>
      r.request().url().startsWith(url) ||
      r
        .request()
        .url()
        .startsWith('blob:' + url)
        ? r.continue()
        : r.abort(),
    )
    p.setDefaultTimeout(5200)
    p.on('pageerror', (e) => errors.push(String(e)))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const wait = (n) => p.waitForTimeout(n)
    const shot = async (n) => {
      await wait(600)
      await p.screenshot({ path: 'review/' + width + '-' + n + '.png', scale: 'css' })
    }
    const click = (id) => (touch ? p.tap('#' + id) : p.click('#' + id))
    const login = async (pass) => {
      await p.fill('#password', pass)
      await click('enter')
    }
    const at = async (n) => {
      await p.waitForFunction((n) => document.querySelector('#position').textContent === n, n)
    }
    const jump = async (i) => {
      await wait(600)
      await click('contents')
      await p.waitForSelector('dialog')
      await p.locator('#choices button').nth(i).click()
    }
    const check = async (label) => {
      const bad = await p.evaluate(() =>
        [...document.querySelectorAll('button:not(dialog *),#book,input,.picture')]
          .filter((el) => {
            const b = el.getBoundingClientRect()
            return (
              b.width &&
              (b.left < -0.5 ||
                b.right > innerWidth + 0.5 ||
                b.top < -0.5 ||
                b.bottom > innerHeight + 0.5)
            )
          })
          .map((el) => [el.id || el.className, el.getBoundingClientRect().toJSON()]),
      )
      assert.deepEqual(bad, [], String(label) + ' ' + JSON.stringify(bad))
    }
    await p.goto(url)
    const manifest = await p.evaluate(async () => {
      const link = document.querySelector('link[rel=manifest]')
      return (await fetch(link.href)).json()
    })
    assert.equal(manifest.display, 'standalone')
    if (useWebkit) {
      // Desktop WebKit has no hardware cutout. Simulate the insets independently of the viewport.
      await p.addStyleTag({ content: `
        @media (orientation: portrait) { :root { --safe-top: 62px; --safe-bottom: 34px } }
        @media (orientation: landscape) { :root { --safe-left: 62px; --safe-right: 62px; --safe-bottom: 21px } }
      ` })
    }
    const capture = async (label) => {
      await p.screenshot({ path: 'review/' + width + '-' + label + '.png', scale: 'css' })
    }
    await wait(1650)
    await shot('entry')
    if (touch) {
      await p.setViewportSize({ width: 320, height: 568 })
      await wait(400)
      await check('narrow entry')
      await shot('small')
      await p.focus('#password')
      await p.setViewportSize({ width: 390, height: 420 })
      await wait(500)
      await check('keyboard')
      await p.setViewportSize({ width, height })
      await wait(450)
    }
    await login('incorrect')
    await p
      .locator('#error')
      .getByText(/не подошёл/)
      .waitFor()
    await shot('error')
    await login(secret)
    await p.waitForSelector('#book img')
    await wait(490)
    await capture('unseal')
    await wait(740)
    await shot('cover')
    await check('cover')
    if (useWebkit) {
      assert((await p.locator('#leave').boundingBox()).y >= 62)
      const open = await p.locator('#open').boundingBox()
      assert(open.y + open.height <= height - 34)
    }
    // A hovering cover never has a stationary bounding box.
    const cover = await p.locator('#book').boundingBox()
    if (touch) await p.touchscreen.tap(cover.x + cover.width / 2, cover.y + cover.height / 2)
    else await p.mouse.click(cover.x + cover.width / 2, cover.y + cover.height / 2)
    await wait(410)
    await capture('opening')
    await at('Посвящение')
    await shot('intro')
    await click('forward')
    await at('Рисунок 1 из 10')
    await shot('drawing')
    await p.keyboard.press('ArrowLeft')
    await at('Посвящение')
    await wait(600)
    const session = touch ? await p.context().newCDPSession(p) : null
    async function stroke(selector, points) {
      const b = await p.locator(selector).boundingBox()
      for (let i = 0; i < points.length; i++) {
        const [u, v] = points[i],
          x = b.x + b.width * u,
          y = b.y + b.height * v
        if (touch)
          await session.send('Input.dispatchTouchEvent', {
            type: i ? 'touchMove' : 'touchStart',
            touchPoints: [{ x, y }],
          })
        else {
          await p.mouse.move(x, y)
          if (!i) await p.mouse.down()
        }
      }
      if (touch) await wait(180)
      if (touch) await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      else await p.mouse.up()
    }
    await stroke('#book', [
      [0.94, 0.5],
      [0.6, 0.5],
      [0.2, 0.5],
    ])
    await at('Рисунок 1 из 10')
    await jump(6)
    await at('Рисунок 5 из 10')
    await click('paint')
    await p.waitForSelector('canvas')
    await wait(650)
    await p.locator('#size').fill('26')
    await stroke('canvas', [
      [0.91, 0.37],
      [0.5, 0.4],
      [0.18, 0.54],
      [0.8, 0.63],
    ])
    await shot('brush')
    assert(
      await p
        .locator('canvas')
        .evaluate(
          (el) => el.getContext('2d').getImageData(el.width * 0.5, el.height * 0.4, 1, 1).data[3] < 5,
        ),
    )
    await check('brush')
    if (touch) {
      await click('rotate')
      await shot('rotated')
      await check('rotated')
      await stroke('canvas', [
        [0.8, 0.15],
        [0.8, 0.5],
      ])
      assert(
        await p
          .locator('canvas')
          .evaluate(
            (el) => el.getContext('2d').getImageData(el.width * 0.45, el.height * 0.2, 1, 1).data[3] < 5,
          ),
      )
      for (const [w, h] of [
        [320, 568],
        [844, 390],
        [568, 320],
        [412, 915],
        [768, 1024],
        [390, 844],
      ]) {
        await p.setViewportSize({ width: w, height: h })
        await wait(650)
        await check(w)
        if (w === 844 || w === 320) await shot('brush-' + w)
      }
    }
    await click('reveal')
    assert.equal(await p.locator('#book').evaluate(el => getComputedStyle(el).animationDuration), '5.8s')
    await wait(1680)
    await capture('memory')
    await wait(1600)
    assert.equal(await p.locator('.effect').count(), 1)
    await p.waitForSelector('.effect', { state: 'detached' })
    await shot('photo')
    await click('reset')
    assert.equal(await p.locator('.effect').count(), 0)
    assert(
      await p
        .locator('canvas')
        .evaluate(
          (el) =>
            el.getContext('2d').getImageData(el.width * 0.5, el.height * 0.4, 1, 1).data[3] === 255,
        ),
    )
    await p.locator('#size').fill('35')
    await stroke(
      'canvas',
      Array.from({ length: 11 }, (_, i) => [
        [0.01, i / 10],
        [0.99, i / 10],
      ]).flat(),
    )
    await p.waitForSelector('#continue')
    await p.waitForSelector('.effect')
    await wait(850)
    await click('continue')
    await at('Рисунок 6 из 10')
    await jump(9)
    await at('Рисунок 8 из 10')
    await shot('portrait')
    await jump(12)
    await at('Задняя обложка')
    await shot('back')
    await click('close')
    await at('Обложка')
    await wait(1300)
    await click('leave')
    await p.waitForSelector('#password')
    await login(secret)
    await p.waitForSelector('#book img')
    if (touch || useWebkit) {
      await wait(1500)
      await p.emulateMedia({ reducedMotion: 'reduce' })
      await p.setViewportSize({ width: 568, height: 320 })
      await p.evaluate(
        () =>
          new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      )
      await check('small cover')
      await click('open')
      await at('Посвящение')
      await check('small intro')
      for (let i = 1; i <= 10; i++) {
        await click('forward')
        await at('Рисунок ' + i + ' из 10')
        await check('small ' + i)
        await click('paint')
        await p.waitForSelector('canvas')
        await click('reveal')
        await p.waitForSelector('#continue')
        await check('photo ' + i)
        await click('done')
      }
      await click('forward')
      await at('Задняя обложка')
      await check('small back')
      console.log('All 10 pairs and reduced motion passed')
    }
    await p.reload()
    await p.waitForSelector('#password')
    console.log(width, 'passed')
    await p.close()
  }
} finally {
  console.log('errors', errors)
  await browser.close()
  await server.close()
}
assert.deepEqual(errors, [])
