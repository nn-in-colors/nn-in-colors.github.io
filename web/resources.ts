import { derive, openAsset, rounds } from './crypto.ts'
import { pages } from './album.ts'

async function get(path: string, signal?: AbortSignal) {
  const response = await fetch('/book/' + path, { signal, cache: 'no-store' })
  if (!response.ok) throw Error('Нет данных')
  return response
}

export async function unlock(password: string) {
  const meta = await (await get('meta.json')).json()
  if (meta.version !== 1 || meta.rounds !== rounds || !/^[a-f0-9]{32}$/.test(meta.salt))
    throw Error('Версия')
  const salt = Uint8Array.from((meta.salt as string).match(/../g)!, (pair) => parseInt(pair, 16))
  const key = await derive(password, salt)
  const controller = new AbortController()
  const cache = new Map<string, Promise<HTMLImageElement>>()

  async function load(id: string) {
    const file = await get(meta.salt.slice(0, 16) + '/' + id + '.bin', controller.signal)
    const bytes = await openAsset(key, id, await file.arrayBuffer())
    const image = new Image()
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }))
    image.src = url
    try {
      await image.decode()
    } finally {
      URL.revokeObjectURL(url)
    }
    return image
  }
  function image(id: string) {
    if (!cache.has(id)) {
      cache.set(
        id,
        load(id).catch((error) => {
          cache.delete(id)
          throw error
        }),
      )
    }
    return cache.get(id)!
  }
  await image('front')
  return {
    image,
    near(index: number) {
      const ids = pages.slice(Math.max(index - 1, 0), index + 2)
      for (const id of cache.keys()) if (!ids.includes(id)) cache.delete(id)
      for (const id of ids) void image(id).catch(() => {})
    },
    clear() {
      controller.abort()
      cache.clear()
    },
  }
}
