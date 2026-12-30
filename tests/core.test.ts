import test from 'node:test'
import assert from 'node:assert/strict'
import { derive, random, seal, openAsset } from '../web/crypto.ts'
import { assets, pages, sources, target } from '../web/album.ts'

test('authenticated encryption, wrong key, substitution and damaged data', async () => {
  const salt = random(16)
  const key = await derive('test input', salt)
  assert.equal(key.extractable, false)
  const input = random(200)
  const data = await seal(key, '01', input)
  assert.deepEqual(new Uint8Array(await openAsset(key, '01', data.buffer)), input)
  assert.notDeepEqual(data.slice(0, 12), (await seal(key, '01', input)).slice(0, 12))
  await assert.rejects(openAsset(await derive('other input', salt), '01', data.buffer))
  await assert.rejects(openAsset(key, '02', data.buffer))
  data[25] ^= 1
  await assert.rejects(openAsset(key, '01', data.buffer))
})
test('printed order and pairs', () => {
  assert.equal(new Set(assets).size, 23)
  assert.deepEqual(pages.slice(0, 2), ['front', 'intro'])
  assert.equal(pages.at(-1), 'back')
  for (let n = 1; n <= 10; n++) {
    const id = String(n).padStart(2, '0')
    assert.equal(pages[n + 1], id)
    assert.equal(sources()[id], 'private/illustrations/' + id + '.png')
    assert.equal(sources()['photo' + id], 'private/photos/' + id + '.webp')
  }
})
test('boundaries and painting lock', () => {
  assert.equal(target(0, -1, false), 0)
  assert.equal(target(12, 1, false), 12)
  assert.equal(target(6, 1, false), 7)
  assert.equal(target(6, -1, false), 5)
  assert.equal(target(6, 1, true), 6)
  assert.equal(target(6, -1, true), 6)
})
