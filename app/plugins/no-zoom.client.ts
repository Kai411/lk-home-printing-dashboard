// iPhone Safari ignores user-scalable=no, so block pinch zoom here.
// Double-tap zoom is turned off in CSS (touch-action: manipulation).
export default defineNuxtPlugin(() => {
  const stop = (e: Event) => e.preventDefault()
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, stop, { passive: false })
  document.addEventListener('touchmove', (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault() }, { passive: false })
})
