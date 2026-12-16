/** Shared bits for the 4R print tools: 300 dpi sheet maths, borderless scale fix, saving JPGs. */
export const DPI = 300
export const MM = DPI / 25.4
export const px = (mm: number) => Math.round(mm * MM)

export function useCalibration() {
  const cal = useState('cal4r', () => {
    if (import.meta.server) return 100
    try { return parseFloat(localStorage.getItem('cal4r') || '') || 95.5 } catch { return 95.5 }
  })
  /** Extra borderless fixes: a white margin on every side, and shifting the print (mm, + is right / down). */
  const adj = useState('cal4r-adj', () => {
    const d = { margin: 0, dx: 0.5, dy: -0.5 } // starting values from kai's Brother test print
    if (import.meta.server) return d
    try { return { ...d, ...JSON.parse(localStorage.getItem('cal4r-adj') || '{}') } } catch { return d }
  })
  watch(cal, v => { if (v >= 85 && v <= 110) try { localStorage.setItem('cal4r', String(v)) } catch {} })
  watch(adj, v => { try { localStorage.setItem('cal4r-adj', JSON.stringify(v)) } catch {} }, { deep: true })
  const clamp = (v: unknown, lo: number, hi: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : 0 }
  /** Changes whenever any fix changes, for the tool pages to re-render. */
  const calKey = computed(() => `${cal.value}|${adj.value.margin}|${adj.value.dx}|${adj.value.dy}`)

  /** Borderless printing enlarges and can shift the sheet; shrink, inset and move the content to compensate. */
  function applyCal(cv: HTMLCanvasElement) {
    const f = (cal.value >= 85 && cal.value <= 110 ? cal.value : 100) / 100
    const m = px(clamp(adj.value.margin, 0, 15)), dx = px(clamp(adj.value.dx, -10, 10)), dy = px(clamp(adj.value.dy, -10, 10))
    const W = cv.width, H = cv.height
    const s = f * Math.min((W - 2 * m) / W, (H - 2 * m) / H)
    if (Math.abs(s - 1) < 1e-4 && !dx && !dy) return
    const t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d')!.drawImage(cv, 0, 0)
    const x = cv.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H)
    const w = W * s, h = H * s; x.imageSmoothingQuality = 'high'; x.drawImage(t, (W - w) / 2 + dx, (H - h) / 2 + dy, w, h)
  }
  return { cal, adj, calKey, applyCal }
}

/** Mark a JPEG as 300 dpi (canvas JPEGs carry no dpi, so apps print them at the wrong size). */
export async function jpeg300(blob: Blob): Promise<Blob> {
  const b = new Uint8Array(await blob.arrayBuffer())
  // JFIF APP0: FF D8 FF E0 len(2) 'JFIF\0' ver(2) units(1) xdens(2) ydens(2)
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b[3] === 0xe0 && b[6] === 0x4a && b[7] === 0x46 && b[8] === 0x49 && b[9] === 0x46) {
    b[13] = 1; b[14] = 300 >> 8; b[15] = 300 & 255; b[16] = 300 >> 8; b[17] = 300 & 255
    return new Blob([b], { type: 'image/jpeg' })
  }
  // No JFIF header: insert one after SOI
  const app0 = new Uint8Array([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, 300 >> 8, 300 & 255, 300 >> 8, 300 & 255, 0, 0])
  return new Blob([b.subarray(0, 2), app0, b.subarray(2)], { type: 'image/jpeg' })
}

/** A 4R test sheet: 80 mm and 100 mm bars to measure scale, edge rulers to measure what gets cut off. */
export function calibrationSheet() {
  const cv = document.createElement('canvas'); cv.width = px(101.6); cv.height = px(152.4)
  const x = cv.getContext('2d')!, W = cv.width, H = cv.height
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000'; x.strokeStyle = '#000'
  x.font = `${px(3)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'
  // centre cross
  x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - px(5), H / 2); x.lineTo(W / 2 + px(5), H / 2); x.moveTo(W / 2, H / 2 - px(5)); x.lineTo(W / 2, H / 2 + px(5)); x.stroke()
  // ruler bars with mm ticks: 80 mm across near the top, 100 mm down the right-hand side
  const bar = (len: number, horiz: boolean, cx: number, cy: number) => {
    const L = px(len)
    x.lineWidth = 3; x.beginPath()
    if (horiz) { x.moveTo(cx - L / 2, cy); x.lineTo(cx + L / 2, cy) } else { x.moveTo(cx, cy - L / 2); x.lineTo(cx, cy + L / 2) }
    x.stroke()
    for (let i = 0; i <= len; i++) {
      const t = i % 10 === 0 ? px(4) : i % 5 === 0 ? px(2.5) : px(1.5), o = -L / 2 + px(i)
      x.lineWidth = i % 10 === 0 ? 3 : 2; x.beginPath()
      if (horiz) { x.moveTo(cx + o, cy); x.lineTo(cx + o, cy - t) } else { x.moveTo(cx, cy + o); x.lineTo(cx - t, cy + o) }
      x.stroke()
    }
  }
  bar(80, true, W / 2, px(36)); x.fillText('80 mm', W / 2, px(41))
  bar(100, false, px(80), px(93)); x.save(); x.translate(px(85), px(93)); x.rotate(Math.PI / 2); x.fillText('100 mm', 0, 0); x.restore()
  // edge rulers: a tick every mm from each edge, numbered every 2 mm, so you can read how much was cut off
  x.font = `${px(2.2)}px sans-serif`
  const edge = (side: 'top' | 'bottom' | 'left' | 'right') => {
    for (let mm = 0; mm <= 8; mm++) {
      const d = px(mm), len = mm % 2 === 0 ? px(4) : px(2.5)
      x.lineWidth = 2; x.beginPath()
      if (side === 'top') { x.moveTo(W / 2 - len, d); x.lineTo(W / 2 + len, d) }
      if (side === 'bottom') { x.moveTo(W / 2 - len, H - d); x.lineTo(W / 2 + len, H - d) }
      if (side === 'left') { x.moveTo(d, H / 2 + px(10) - len); x.lineTo(d, H / 2 + px(10) + len) }
      if (side === 'right') { x.moveTo(W - d, H / 2 + px(10) - len); x.lineTo(W - d, H / 2 + px(10) + len) }
      x.stroke()
      if (mm && mm % 2 === 0) {
        if (side === 'top') x.fillText(String(mm), W / 2 + px(7), d)
        if (side === 'bottom') x.fillText(String(mm), W / 2 + px(7), H - d)
        if (side === 'left') x.fillText(String(mm), d, H / 2 + px(4))
        if (side === 'right') x.fillText(String(mm), W - d, H / 2 + px(4))
      }
    }
  }
  ;(['top', 'bottom', 'left', 'right'] as const).forEach(edge)
  x.font = `${px(3)}px sans-serif`
  x.fillText('4R calibration test', W / 2, px(20)); x.fillText('print borderless at 100%', W / 2, px(25))
  x.textAlign = 'left'; ['Measure both bars.', 'On each edge ruler, read', 'the first mm mark you', 'can see: that is how', 'much was cut off.'].forEach((t, i) => x.fillText(t, px(12), px(100) + i * px(5)))
  return cv
}

export async function saveBlob(blob: Blob, filename: string) {
  if (blob.type === 'image/jpeg') blob = await jpeg300(blob)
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
