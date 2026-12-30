type Point = { x: number; y: number }

export function painting(
  drawing: HTMLImageElement,
  photo: HTMLImageElement,
  size: HTMLInputElement,
  onFinish: () => void,
) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Проведи кистью по рисунку, чтобы проявить фотографию')
  canvas.width = drawing.naturalWidth
  canvas.height = drawing.naturalHeight
  const ctx = canvas.getContext('2d')!
  const cursor = document.createElement('span')
  cursor.className = 'tip'
  const sample = document.createElement('canvas')
  sample.width = sample.height = 64
  const small = sample.getContext('2d', { willReadFrequently: true })!
  let prev: Point | undefined
  let finished = false
  let lastCheck = 0
  let pointer: number | undefined
  let radius = 1
  const brush = document.createElement('canvas')
  brush.width = brush.height = 256
  const ink = brush.getContext('2d')!
  const edge = ink.createRadialGradient(128, 128, 0, 128, 128, 128)
  edge.addColorStop(0, 'black')
  edge.addColorStop(0.52, 'black')
  edge.addColorStop(1, 'transparent')
  ink.fillStyle = edge
  ink.fillRect(0, 0, 256, 256)

  function resize() {
    radius = (+size.value / 200) * Math.min(canvas.width, canvas.height)
    cursor.style.width = (radius * 200) / canvas.width + '%'
  }
  size.oninput = resize
  resize()
  function reset() {
    finished = false
    pointer = prev = undefined
    canvas.classList.remove('finished')
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(drawing, 0, 0)
    ctx.globalCompositeOperation = 'destination-out'
  }
  reset()
  function finish() {
    if (finished) return
    finished = true
    cursor.hidden = true
    canvas.classList.add('finished')
    onFinish()
  }
  function check() {
    small.clearRect(0, 0, 64, 64)
    small.drawImage(canvas, 0, 0, 64, 64)
    const data = small.getImageData(0, 0, 64, 64).data
    let alpha = 0
    for (let i = 3; i < data.length; i += 4) alpha += data[i]
    if (alpha < 0.22 * 255 * 4096) finish()
    lastCheck = performance.now()
  }
  function move(e: PointerEvent) {
    if (finished || !e.isPrimary) return
    const box = canvas.getBoundingClientRect()
    const u = (e.clientX - box.left) / box.width,
      v = (e.clientY - box.top) / box.height
    const rotated = canvas.closest('.rotated')
    const x = (rotated ? v : u) * canvas.width
    const y = (rotated ? 1 - u : v) * canvas.height
    cursor.hidden = false
    cursor.style.left = (x * 100) / canvas.width + '%'
    cursor.style.top = (y * 100) / canvas.height + '%'
    if (pointer !== e.pointerId) return
    const from = prev ?? { x, y }
    const dx = x - from.x,
      dy = y - from.y
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (radius * 0.18)))
    for (let i = 1; i <= steps; i++) {
      ctx.drawImage(
        brush,
        from.x + (dx * i) / steps - radius,
        from.y + (dy * i) / steps - radius,
        radius * 2,
        radius * 2,
      )
    }
    prev = { x, y }
    if (performance.now() - lastCheck > 240) check()
  }
  cursor.hidden = true
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || finished) return
    canvas.setPointerCapture(e.pointerId)
    pointer = e.pointerId
    move(e)
  }
  canvas.onpointermove = move
  canvas.onpointerleave = () => (cursor.hidden = true)
  canvas.onlostpointercapture = () => {
    pointer = prev = undefined
    cursor.hidden = true
    if (!finished) check()
  }
  photo.alt = 'Цветной оригинал'
  return {
    canvas,
    photo,
    cursor,
    reset,
    finish,
    dispose() {
      size.oninput = null
      canvas.width = canvas.height = 0
      canvas.remove()
      photo.remove()
      cursor.remove()
    },
  }
}
