import { readFile, readdir, mkdir, copyFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { assets } from '../web/album.ts'
import { rounds } from '../web/crypto.ts'

const release = existsSync('sealed/meta.json')
if (!release && process.env.CI) throw Error('В CI разрешён только финальный комплект sealed/')
const dir = release ? 'sealed' : 'private/review-vault'
if (!existsSync(dir + '/meta.json')) throw Error('Запустите npm run album:review или npm run album:seal')
const meta = JSON.parse(await readFile(dir + '/meta.json', 'utf8'))
if (
  meta.version !== 1 ||
  meta.rounds !== rounds ||
  meta.review !== !release ||
  !/^[0-9a-f]{32}$/.test(meta.salt)
)
  throw Error('Неверные параметры комплекта')
const out = 'dist/book'
await mkdir(out)
const password = existsSync('private/access.txt') ? await readFile('private/access.txt', 'utf8') : null
for (const path of await readdir('dist', { recursive: true })) {
  if (['book', 'assets'].includes(path)) continue
  if (path !== 'index.html' && !/^assets[/\\][\w.-]+\.(js|css|woff2|svg|webmanifest)$/.test(path)) throw Error(path)
  const data = await readFile('dist/' + path)
  if (
    (password && data.includes(password)) ||
    /private\/|references\/|data:image\/(png|webp|jpeg)/i.test(data.toString())
  )
    throw Error(path)
}
const revision = meta.salt.slice(0, 16)
await mkdir(out + '/' + revision)
for (const name of assets) {
  const filename = name + '.bin'
  const data = await readFile(dir + '/' + filename)
  if (data.length < 32 || /^(RIFF|.PNG|%PDF)/s.test(data.toString('latin1', 0, 4))) throw Error(filename)
  if (meta.hashes[name] !== createHash('sha256').update(data).digest('hex'))
    throw Error('Повреждён ' + filename)
  await writeFile(out + '/' + revision + '/' + filename, data)
}
await writeFile(out + '/meta.json', JSON.stringify({ version: 1, rounds, salt: meta.salt }))
for (const font of ['cormorant-garamond', 'great-vibes', 'marck-script']) {
  await copyFile('node_modules/@fontsource/' + font + '/LICENSE', 'dist/' + font + '-LICENSE.txt')
}
console.log(
  release ? 'Финальная сборка' : 'Только для локальной проверки',
  assets.length,
  'шифротекстов',
)
