export function motion(ms: number) {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 0
    : navigator.hardwareConcurrency <= 2
      ? ms * 0.6
      : ms
}

// Keep the wire side fixed. Once vertical, the blank verso folds behind the binding.
export function turn(sheet: HTMLElement, back: boolean, cover: boolean) {
  return sheet.animate(
    [
      { transform: 'rotateY(0deg) skewY(0deg) scaleX(1)', boxShadow: '0 2px 6px #40281920' },
      {
        transform: 'rotateY(-77deg) skewY(-2deg) scaleX(.98)',
        boxShadow: '15px 3px 42px #40281962',
        offset: 0.52,
      },
      {
        transform: 'rotateY(-122deg) skewY(-1deg) scaleX(.66)',
        boxShadow: '4px 3px 12px #40281924',
        offset: 0.72,
      },
      { transform: 'rotateY(-179deg) skewY(0deg) scaleX(.01)', boxShadow: '0 0 0 transparent' },
    ],
    {
      duration: motion(cover ? 1120 : 740),
      easing: 'cubic-bezier(.42,0,.2,1)',
      direction: back ? 'reverse' : 'normal',
      fill: 'both',
    },
  )
}

export function gestures(
  el: HTMLElement,
  begin: (delta: number) => Animation | undefined,
  settle: (commit: boolean) => void,
  fallback: (delta: number) => void,
  tap: () => void,
) {
  let x = 0,
    active = false,
    sign = 0,
    animation: Animation | undefined
  let progress = 0
  el.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || el.closest('.painting')) return
    el.setPointerCapture(e.pointerId)
    x = e.clientX
    active = true
    sign = progress = 0
  }
  el.onpointermove = (e) => {
    if (!active || !e.isPrimary) return
    const dx = x - e.clientX
    if (!sign && Math.abs(dx) > 7) {
      sign = Math.sign(dx)
      animation = begin(sign)
      animation?.pause()
    }
    progress = Math.max(0, (dx * sign) / el.clientWidth)
    if (!animation) return
    animation.currentTime =
      Math.min(0.94, progress * 0.9) * Number(animation.effect!.getTiming().duration)
  }
  el.onlostpointercapture = (e) => {
    if (!active || !e.isPrimary) return
    active = false
    if (animation) settle(progress > 0.19)
    else if (!sign) tap()
    else if (progress > 0.19) fallback(sign)
    animation = undefined
  }
  el.onpointercancel = () => {
    if (animation) settle(false)
    animation = undefined
    active = false
  }
}
