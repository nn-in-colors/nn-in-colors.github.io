import { motion } from './turn.ts'

const tau = Math.PI * 2
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const out = (x: number) => 1 - (1 - clamp(x)) ** 3
const heart = new Path2D(
  'M0 .89 C-.17 .65 -1 .08 -1 -.41 C-1 -.99 -.28 -1.12 0 -.49 C.28 -1.12 1 -.99 1 -.41 C1 .08 .17 .65 0 .89Z',
)
const half = new Path2D('M0 .89 C.17 .65 1 .08 1 -.41 C1 -.99 .28 -1.12 0 -.49Z')
const star = new Path2D('M0 -1Q.1 -.1 .78 0Q.1 .1 0 1Q-.1 .1 -.78 0Q-.1 -.1 0 -1')
let clear = () => {}

export function stopEffect() {
  clear()
}

// Only allocate the full-screen drawing surface while a transition is playing.
function scene(
  duration: number,
  draw: (c: CanvasRenderingContext2D, t: number, w: number, h: number) => void,
) {
  clear()
  if (!motion(1)) return
  const layer = document.createElement('canvas')
  layer.className = 'effect'
  layer.setAttribute('aria-hidden', 'true')
  const c = layer.getContext('2d')
  if (!c) return
  document.body.append(layer)
  const w = innerWidth,
    h = innerHeight
  const dpi = Math.min(devicePixelRatio, 1.6, Math.sqrt(2400000 / (w * h)))
  layer.width = w * dpi
  layer.height = h * dpi
  const start = performance.now()
  let frame = 0
  clear = () => {
    cancelAnimationFrame(frame)
    layer.remove()
    clear = () => {}
  }
  function tick(now: number) {
    const t = Math.max(0, (now - start) / duration)
    if (t >= 1 || !motion(1)) return clear()
    c!.setTransform(dpi, 0, 0, dpi, 0, 0)
    c!.clearRect(0, 0, w, h)
    c!.save()
    draw(c!, t, w, h)
    c!.restore()
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

function ornament(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  a: number,
  angle: number,
  fold: number,
  gold: boolean,
) {
  if (a <= 0 || r < 0.4) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(r * fold, r)
  c.globalAlpha = clamp(a)
  c.fillStyle = gold ? '#ffd17e' : '#8d293f'
  c.fill(gold ? star : heart)
  c.fillStyle = gold ? '#fff5ce' : '#df7b79'
  if (gold) c.scale(0.54, 0.54)
  c.fill(gold ? star : half)
  c.restore()
}

export async function unseal(welcome: HTMLElement) {
  if (!motion(1)) return
  const letter = welcome.querySelector('.letter')!.getBoundingClientRect()
  const origin = letter.height ? letter.top + letter.height / 2 : innerHeight / 2
  scene(motion(1700), (c, t, w, h) => {
    const x = w / 2,
      y = origin + (h / 2 - origin) * out(t / 0.5)
    c.translate(x, y)
    const extent = Math.max(w, h) * 1.6
    const radius = 10 + extent * clamp((t - 0.05) / 0.39) ** 3
    c.scale(radius, radius)
    c.fillStyle = '#722f37'
    c.fill(heart)
    c.strokeStyle = '#e7b578'
    c.lineWidth = 2 / radius
    c.stroke(heart)
    if (t > 0.44) {
      c.globalCompositeOperation = 'destination-out'
      const hole = clamp((t - 0.44) / 0.56) ** 2
      c.scale(hole, hole)
      c.fill(heart)
      c.globalCompositeOperation = 'source-over'
      c.lineWidth = 4 / (hole * radius)
      c.stroke(heart)
    }
  })
  await welcome.animate(
    [
      { transform: 'perspective(900px) translateZ(0)' },
      { transform: 'perspective(900px) translateZ(-160px) rotateX(14deg)', opacity: 0.5 },
      { transform: 'perspective(900px) translateZ(-580px) rotateX(34deg)', opacity: 0 },
    ],
    { duration: motion(730), easing: 'ease-in' },
  ).finished
}

// Rasterize the reflection once. Each frame only projects a small sprite.
function memory(photo: HTMLImageElement) {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 320
  const c = sprite.getContext('2d')!
  c.translate(160, 160)
  const halo = c.createRadialGradient(0, 0, 85, 0, 0, 160)
  halo.addColorStop(0, '#ffb017ca')
  halo.addColorStop(1, '#ffb01700')
  c.fillStyle = halo
  c.fillRect(-160, -160, 320, 320)
  c.beginPath()
  c.arc(0, 0, 101, 0, tau)
  c.clip()
  c.fillStyle = '#ffb323'
  c.fillRect(-105, -105, 210, 210)
  const ratio = photo.naturalWidth / photo.naturalHeight
  const width = 210 * Math.max(1, ratio),
    height = width / ratio
  c.globalAlpha = 0.74
  c.drawImage(photo, -width / 2, -height / 2, width, height)
  c.globalAlpha = 1
  const glass = c.createRadialGradient(-12, -12, 32, 0, 0, 102)
  for (const [offset, color] of [
    [0, '#ffc45028'],
    [0.56, '#ffae2166'],
    [0.85, '#fff093c9'],
    [0.95, '#fffcd7'],
    [1, '#ffae26'],
  ] as const)
    glass.addColorStop(offset, color)
  c.fillStyle = glass
  c.fillRect(-104, -104, 208, 208)
  c.fillStyle = '#fff9dccc'
  c.beginPath()
  c.ellipse(-46, -64, 28, 8, -0.56, 0, tau)
  c.fill()
  c.beginPath()
  c.arc(-72, -36, 6, 0, tau)
  c.fill()
  return sprite
}

export function celebrate(book: HTMLElement, photo: HTMLImageElement) {
  if (!motion(1)) return
  const orb = memory(photo)
  const box = book.getBoundingClientRect()
  const cx = box.left + box.width / 2,
    cy = box.top + box.height / 2
  const small = navigator.hardwareConcurrency <= 2
  const count = small ? 68 : 155
  // Project two counter-rotating streams from the print towards the viewer.
  const duration = Number(getComputedStyle(book).getPropertyValue('--memory-ms'))
  scene(duration, (c, t, w, h) => {
    const rx = Math.min(w * 0.47, box.width * 0.66 + 40)
    const ry = Math.min(h * 0.45, box.height * 0.65 + 35)
    const fade = clamp((1 - t) * 4)
    // Keep the focus on the photograph, especially on narrow screens.
    const visibility = (x: number, y: number) => {
      const edge = Math.max(Math.abs(x - cx) / box.width, Math.abs(y - cy) / box.height)
      return clamp((edge - 0.34) * 8) * clamp((h - y - 90) / 58) * clamp((y - 44) / 50)
    }
    for (let i = 0; i < (small ? 4 : 6); i++) {
      const side = i % 2 ? 1 : -1
      const u = clamp((t - 0.058 * i) * 1.4)
      const z = Math.sin(tau * u + i * 1.7)
      const perspective = 1 / (1 - 0.43 * z)
      const r = Math.min(w * 0.105, h * 0.095) * perspective * (i < 2 ? 1 : 0.52)
      const x = cx + side * (Math.min(w * 0.41, box.width * 0.55 + 24) + Math.cos(u * 6 + i) * w * 0.065)
      const y = cy + (1 - u * 2) * h * 0.54
      c.globalAlpha = visibility(x, y) * clamp(u * 8) * fade * clamp((1 - u) * 6) * (0.74 + z * 0.25)
      c.drawImage(orb, x - r, y - r, r * 2, r * 2)
    }
    c.globalAlpha = 1
    for (let i = 0; i < count; i++) {
      const u = i / count
      const p = clamp((t - (0.14 * (i % 9)) / 9) / 0.86)
      const phase = tau * u
      const spin = phase + (i % 2 ? 1 : -1) * 3.8 * (1 - out(p / 0.65))
      const depth = Math.cos(phase * 11 + t * 4)
      const scale = 1 / (1 - 0.36 * depth)
      const orbit = out(p / 0.52) * (1 + clamp((p - 0.64) / 0.36) ** 2 * 1.25)
      const heartX = Math.sin(phase) ** 3
      const heartY =
        (-13 * Math.cos(phase) +
          5 * Math.cos(2 * phase) +
          2 * Math.cos(3 * phase) +
          Math.cos(4 * phase)) /
        17
      const blend = out((p - 0.16) / 0.38)
      const spread = 0.97 + 0.06 * depth
      const x = cx + rx * orbit * ((1 - blend) * Math.cos(spin) * scale + blend * heartX * spread)
      const y = cy + ry * orbit * ((1 - blend) * Math.sin(spin) * scale + blend * heartY * spread)
      const gold = i % 11 !== 0
      const size = gold ? 1.8 + (i % 5) * 1.1 : 7 + 5 * scale
      ornament(
        c,
        x,
        y,
        size * scale,
        visibility(x, y) * fade * clamp(p * 6) * (0.78 + 0.22 * Math.sin(phase * 8 + t * 20)),
        spin * 0.27,
        gold ? 1 : Math.cos(phase * 7 + t * 9),
        gold,
      )
    }
  })
}
