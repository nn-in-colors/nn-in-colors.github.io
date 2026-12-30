export const drawings = Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, '0'))
export const pages = ['front', 'intro', ...drawings, 'back']
export const assets = [...pages, ...drawings.map((n) => 'photo' + n)]
export function title(i: number) {
  return (
    ['Обложка', 'Посвящение'][i] ??
    (i === pages.length - 1 ? 'Задняя обложка' : 'Рисунок ' + (i - 1) + ' из 10')
  )
}

export function target(current: number, delta: number, painting: boolean) {
  return painting ? current : Math.max(0, Math.min(pages.length - 1, current + delta))
}
export function sources() {
  const sources: Record<string, string> = {
    front: 'private/covers/front.png',
    back: 'private/covers/back.png',
    intro: 'private/pages/00_intro.png',
  }
  for (const n of drawings) {
    sources[n] = 'private/illustrations/' + n + '.png'
    sources['photo' + n] = 'private/photos/' + n + '.webp'
  }
  return sources
}
