/** Shared bits for the 4R print tools: 300 dpi sheet maths, borderless scale fix, saving JPGs. */
export const DPI = 300
export const MM = DPI / 25.4
export const px = (mm: number) => Math.round(mm * MM)

export function useCalibration() {
  const cal = useState('cal4r', () => {
    if (import.meta.server) return 100
    try { return parseFloat(localStorage.getItem('cal4r') || '') || 100 } catch { return 100 }
  })
  watch(cal, v => { if (v >= 85 && v <= 110) try { localStorage.setItem('cal4r', String(v)) } catch {} })
  /** Borderless printing enlarges the sheet; shrink the content around the centre to compensate. */
  function applyCal(cv: HTMLCanvasElement) {
    const f = (cal.value >= 85 && cal.value <= 110 ? cal.value : 100) / 100
    if (Math.abs(f - 1) < 1e-4) return
    const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; t.getContext('2d')!.drawImage(cv, 0, 0)
    const x = cv.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height)
    const w = cv.width * f, h = cv.height * f; x.imageSmoothingQuality = 'high'; x.drawImage(t, (cv.width - w) / 2, (cv.height - h) / 2, w, h)
  }
  return { cal, applyCal }
}

export function saveBlob(blob: Blob, filename: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

/** Debounced canvas -> JPEG object URL for the preview <img>. */
export function useSheetPreview() {
  const url = ref('')
  let blob: Blob | null = null, tm: ReturnType<typeof setTimeout> | undefined
  function update(cv: HTMLCanvasElement) {
    clearTimeout(tm)
    tm = setTimeout(() => cv.toBlob(b => { if (!b) return; blob = b; if (url.value) URL.revokeObjectURL(url.value); url.value = URL.createObjectURL(b) }, 'image/jpeg', 0.95), 60)
  }
  onBeforeUnmount(() => { clearTimeout(tm); if (url.value) URL.revokeObjectURL(url.value) })
  return { url, update, getBlob: () => blob }
}
