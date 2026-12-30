import './style.css'
import './motion.css'
import { unseal, celebrate, stopEffect } from './motion.ts'
import { pages, title, target } from './album.ts'
import { unlock } from './resources.ts'
import { painting } from './paint.ts'
import { gestures, motion, turn } from './turn.ts'

const $ = (id: string) => document.getElementById(id)!
const button = (id: string) => $(id) as HTMLButtonElement
const welcome = $('welcome'),
  reader = $('reader'),
  book = $('book'),
  sheets = $('sheets')
const dialog = document.querySelector('dialog')!
const password = $('password') as HTMLInputElement
const form = document.querySelector('form')!
const stage = $('stage')
let vault: Awaited<ReturnType<typeof unlock>> | undefined
let index = 0,
  busy = false
let paint: ReturnType<typeof painting> | undefined
let rotated = false
let drawing: HTMLImageElement
let current: HTMLElement
let nextSheet: HTMLElement
let flip: Animation | undefined
let destination = 0
let complete = false
const arrows = document.querySelector('nav')!

document.querySelectorAll('.icon').forEach((el) => {
  el.setAttribute('viewBox', '0 0 24 24')
  el.setAttribute('aria-hidden', 'true')
})
const accents = [
  [19, 34, 25, -17],
  [74, 17, 17, 16],
  [82, 61, 32, 12],
  [32, 83, 17, -12],
  [9, 49, 21],
  [26, 18, 14],
  [25, 62, 14],
  [68, 76, 20],
  [90, 44, 13],
  [71, 43, 20],
  [43, 91, 11],
  [57, 8, 12],
]
$('sparks').innerHTML = accents
  .map(
    ([x, y, w, r = 0], i) =>
      '<svg viewBox="0 0 24 24" style="left:' +
      x +
      '%;top:' +
      y +
      '%;width:' +
      w +
      'px;rotate:' +
      r +
      'deg;animation-delay:-' +
      i +
      's"><use href="#' +
      (r ? 'heart' : 'star') +
      '"/></svg>',
  )
  .join('')
$('rings').innerHTML = '<b></b>'.repeat(19)

function mask(show: boolean) {
  password.type = show ? 'text' : 'password'
  $('toggle').setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль')
  $('toggle').classList.toggle('visible', show)
}
$('toggle').onclick = () => mask(password.type === 'password')
password.oninput = () => {
  password.removeAttribute('aria-invalid')
  $('error').textContent = ''
}
form.onsubmit = async (e) => {
  e.preventDefault()
  if (busy) return
  busy = true
  password.blur()
  button('enter').disabled = true
  $('error').textContent = 'Открываем…'
  try {
    if (!window.crypto?.subtle) {
      $('error').textContent = 'Для входа нужен HTTPS или localhost.'
      return
    }
    vault = await unlock(password.value)
    password.value = ''
    mask(false)
    $('error').textContent = ''
    await unseal(welcome)
    welcome.hidden = true
    reader.hidden = false
    document.body.classList.add('reading')
    index = 0
    drawing = await vault.image('front')
    current = sheet(0, drawing)
    sheets.replaceChildren(current)
    refresh()
    vault.near(0)
    preload()
    $('open').focus({ preventScroll: true })
  } catch (error) {
    $('error').textContent =
      error instanceof DOMException && error.name === 'OperationError'
        ? 'Пароль не подошёл. Попробуй ещё раз.'
        : 'Не удалось открыть альбом. Обнови страницу.'
    password.setAttribute('aria-invalid', 'true')
    password.select()
  } finally {
    busy = false
    button('enter').disabled = false
  }
}

function sheet(i: number, image: HTMLImageElement) {
  const leaf = document.createElement('div')
  leaf.className = 'sheet'
  const inner = document.createElement('div')
  inner.className = 'picture'
  image.alt = title(i)
  image.draggable = false
  inner.append(image)
  leaf.append(inner)
  if (i >= 2 && i < 12) {
    leaf.classList.add('drawing')
    const n = document.createElement('small')
    n.textContent = String(i - 1)
    leaf.append(n)
  }
  return leaf
}

function fit() {
  if (!vault || reader.hidden) return
  const ratio = drawing.naturalWidth / drawing.naturalHeight
  const canRotate = !!paint && ratio > 1 && stage.clientHeight > stage.clientWidth
  if (!canRotate) rotated = false
  $('rotate').hidden = !canRotate
  $('rotate').setAttribute('aria-pressed', String(rotated))
  book.classList.toggle('rotated', rotated)
  const width = rotated
    ? Math.min(stage.clientHeight * 0.97, stage.clientWidth * 0.99 * ratio)
    : Math.min(
        stage.clientWidth * (index === 0 ? 0.81 : paint ? 0.99 : 0.94),
        stage.clientHeight * (index === 0 ? 0.87 : 0.96) * ratio,
        1050,
      )
  book.style.width = width + 'px'
  book.style.height = width / ratio + 'px'
  book.classList.toggle('wide', ratio > 1)
}
$('rotate').onclick = () => {
  rotated = !rotated
  fit()
}
new ResizeObserver(fit).observe(stage)
function refresh() {
  fit()
  const art = index >= 2 && index < 12
  $('open').hidden = index !== 0
  $('paint').hidden = !art || !!paint
  $('close').hidden = index !== 12
  arrows.hidden = index === 0 || !!paint
  $('forward').hidden = index === 12
  $('position').textContent = title(index)
  $('tools').hidden = !paint
  $('contents').hidden = !!paint
  $('sizeControl').hidden = $('reveal').hidden = complete
  $('continue').hidden = !complete
  book.classList.toggle('cover', index === 0)
  reader.classList.toggle('front', index === 0)
  reader.classList.toggle('painting', !!paint)
  reader.classList.toggle('complete', complete)
  $('notice').textContent = complete
    ? 'Воспоминание ожило!'
    : paint
      ? 'Проведи кистью по рисунку'
      : index === 1
        ? 'Листай или выбери любую страницу'
        : ''
}
function prepare(to: number, img: HTMLImageElement) {
  busy = true
  destination = to
  nextSheet = sheet(to, img)
  const back = to < index
  if (back) sheets.append(nextSheet)
  else sheets.prepend(nextSheet)
  const moving = back ? nextSheet : current
  moving.classList.add('moving')
  if (index === 0) book.classList.add('opening')
  flip = turn(moving, back, index === 0)
  return flip
}
async function settle(commit: boolean) {
  const anim = flip!
  if (!commit && (!motion(740) || anim.currentTime === 0)) anim.cancel()
  else {
    if (commit) anim.play()
    else anim.reverse()
    await anim.finished.catch(() => {})
    anim.cancel()
  }
  if (commit) {
    current.remove()
    current = nextSheet
    index = destination
    drawing = current.querySelector('img')!
    vault!.near(index)
  } else nextSheet.remove()
  current.classList.remove('moving')
  book.classList.remove('opening')
  busy = false
  flip = undefined
  refresh()
  preload()
}
const adjacent = new Map<number, HTMLImageElement>()
function preload() {
  adjacent.clear()
  const session = vault
  for (const i of [index - 1, index + 1]) {
    if (!pages[i]) continue
    session
      ?.image(pages[i])
      .then((img) => {
        if (session === vault && Math.abs(index - i) === 1) adjacent.set(i, img)
      })
      .catch(() => {})
  }
}
function failed() {
  busy = false
  $('notice').textContent = 'Страница недоступна. Попробуй ещё раз.'
}
async function go(to: number) {
  if (busy || paint || index === to || !vault) return
  busy = true
  try {
    const img = await vault.image(pages[to])
    prepare(to, img)
    await settle(true)
  } catch {
    failed()
  }
}
const step = (delta: number) => go(target(index, delta, !!paint))
$('open').onclick = $('forward').onclick = () => step(1)
$('prev').onclick = () => step(-1)
$('close').onclick = () => go(0)
document.onkeydown = (e) => {
  if (!vault || dialog.open || paint || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'ArrowRight') step(1)
  if (e.key === 'ArrowLeft') step(-1)
}
gestures(
  book,
  (delta) => {
    if (busy || paint) return
    const to = target(index, delta, false)
    const img = adjacent.get(to)
    if (img) return prepare(to, img)
  },
  settle,
  (delta) => step(delta),
  () => {
    if (index === 0) step(1)
  },
)

pages.forEach((_, i) => {
  const item = document.createElement('button')
  item.textContent = i >= 2 && i < 12 ? String(i - 1) : title(i)
  item.setAttribute('aria-label', title(i))
  item.onclick = () => {
    dialog.close()
    go(i)
  }
  $('choices').append(item)
})
$('contents').onclick = () => {
  if (busy) return
  Array.from($('choices').children).forEach((item, i) =>
    item.setAttribute('aria-current', String(i === index)),
  )
  dialog.showModal()
}
$('dismiss').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (
    e.target === dialog &&
    (e.offsetX < 0 || e.offsetX > dialog.clientWidth || e.offsetY < 0 || e.offsetY > dialog.clientHeight)
  )
    dialog.close()
}

$('paint').onclick = async () => {
  if (!vault || busy) return
  busy = true
  $('notice').textContent = 'Готовим кисть…'
  try {
    const photo = await vault.image('photo' + pages[index])
    paint = painting(drawing, photo, $('size') as HTMLInputElement, () => {
      complete = true
      refresh()
      celebrate(book, photo)
    })
    current.querySelector('.picture')!.append(photo, paint.canvas, paint.cursor)
    refresh()
    $('size').focus({ preventScroll: true })
  } catch {
    failed()
  } finally {
    busy = false
  }
}
$('reset').onclick = () => {
  stopEffect()
  complete = false
  paint?.reset()
  refresh()
}
$('reveal').onclick = () => paint?.finish()
function stop() {
  stopEffect()
  paint?.dispose()
  paint = undefined
  complete = false
  vault?.near(index)
  refresh()
}
$('done').onclick = () => {
  stop()
  $('paint').focus()
}
$('continue').onclick = () => {
  stop()
  step(1)
}

$('leave').onclick = async () => {
  if (busy) return
  busy = true
  stopEffect()
  await book.animate(
    [{ opacity: 1 }, { opacity: 0, transform: 'translateY(12vh) rotateX(32deg) scale(.6)' }],
    { duration: motion(480), easing: 'ease-in' },
  ).finished
  reader.hidden = true
  vault?.clear()
  vault = undefined
  if (paint) stop()
  adjacent.clear()
  sheets.replaceChildren()
  current.replaceChildren()
  nextSheet?.replaceChildren()
  drawing.removeAttribute('src')
  document.body.classList.remove('reading')
  welcome.hidden = false
  busy = false
}
window.addEventListener('pageshow', (e) => {
  if (e.persisted && vault) location.reload()
})
