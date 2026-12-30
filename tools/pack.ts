import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { readFile, writeFile, mkdir, rename, rm, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash, randomBytes } from 'node:crypto'
import sharp from 'sharp'
import { sources, drawings } from '../web/album.ts'
import { derive, random, rounds, seal, openAsset } from '../web/crypto.ts'

async function ask() {
  if (!process.stdin.isTTY) throw Error('Запустите в интерактивном терминале')
  const terminal = createInterface({
    input: process.stdin,
    output: new Writable({
      write(_, __, cb) {
        cb()
      },
    }),
    terminal: true,
    historySize: 0,
  })
  try {
    console.log('Введите уникальную длинную парольную фразу (минимум 20 символов, ввод скрыт)')
    const password = await terminal.question('')
    if (password.length > 512) throw Error('Максимум 512 символов')
    if ([...password.trim()].length < 20) throw Error('Слишком короткий пароль')
    console.log('Повторите пароль')
    if ((await terminal.question('')) !== password) throw Error('Пароли различаются')
    return password
  } finally {
    terminal.close()
  }
}

const review = process.argv.includes('--review')
const destination = review ? 'private/review-vault' : 'sealed'
const files = sources()
if (existsSync('private/pages/digital.png')) files.intro = 'private/pages/digital.png'
if (existsSync(destination)) {
  const expected = new Set([...Object.keys(files).map((id) => id + '.bin'), 'meta.json'])
  for (const entry of await readdir(destination, { withFileTypes: true })) {
    if (!entry.isFile() || !expected.has(entry.name)) throw Error('Посторонние файлы в ' + destination)
  }
}
const manifest = JSON.parse(await readFile('private/manifest.json', 'utf8'))
if (manifest.entries.length !== 10) throw Error('Ожидается 10 пар')
for (const [i, n] of drawings.entries()) {
  const e = manifest.entries[i]
  if (
    e.number !== i + 1 ||
    e.pdf_page !== i + 2 ||
    e.photo !== files['photo' + n] ||
    e.illustration !== files[n] ||
    e.printed_page !== 'private/pages/' + n + '.png'
  )
    throw Error('Проверьте соответствие ' + n)
}
const password =
  review && process.argv.includes('--reuse')
    ? await readFile('private/access.txt', 'utf8')
    : review
      ? randomBytes(18).toString('base64url')
      : await ask()
if (review && password.length < 8) throw Error('Нужно хотя бы 8 символов для локального просмотра')
const salt = random(16)
const key = await derive(password, salt)
const tmp = 'private/pack-' + randomBytes(8).toString('hex')
await mkdir(tmp)
const hashes: Record<string, string> = {}
const ivs = new Set<string>()
for (const [id, path] of Object.entries(files)) {
  const image = sharp(path).autoOrient()
  const original = id.startsWith('photo') && (await image.metadata()).orientation === undefined
  const plain = original ? await readFile(path) : await image.webp({ quality: 94, effort: 5 }).toBuffer()
  const data = await seal(key, id, new Uint8Array(plain))
  const iv = Buffer.from(data.subarray(0, 12)).toString('hex')
  if (ivs.has(iv)) throw Error('Повтор IV')
  ivs.add(iv)
  if (!plain.equals(Buffer.from(await openAsset(key, id, data.buffer))))
    throw Error('Ошибка проверки ' + id)
  hashes[id] = createHash('sha256').update(data).digest('hex')
  await writeFile(tmp + '/' + id + '.bin', data)
}
await writeFile(
  tmp + '/meta.json',
  JSON.stringify({ version: 1, rounds, salt: Buffer.from(salt).toString('hex'), review, hashes }),
)
const backup = tmp + '-old'
if (existsSync(destination)) await rename(destination, backup)
try {
  await rename(tmp, destination)
} catch (error) {
  if (existsSync(backup)) await rename(backup, destination)
  throw error
}
if (existsSync(backup)) await rm(backup, { recursive: true })
if (review) await writeFile('private/access.txt', password, { mode: 0o600 })
console.log(
  'Проверено и зашифровано файлов:',
  ivs.size,
  destination,
  review ? 'Временный пароль в private/access.txt' : '',
)
