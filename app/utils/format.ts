export const rm = (v: number) =>
  'RM ' + (Number.isFinite(v) ? v : 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const rmShort = (v: number) => {
  const a = Math.abs(v)
  if (a >= 10000) return 'RM ' + (v / 1000).toLocaleString('en-MY', { maximumFractionDigits: 1 }) + 'k'
  return 'RM ' + v.toLocaleString('en-MY', { maximumFractionDigits: a < 100 ? 2 : 0 })
}

export const qtyFmt = (v: number) => (Number.isFinite(v) ? v : 0).toLocaleString('en-MY', { maximumFractionDigits: 2 })

/** Local yyyy-mm-dd for a Date */
export const isoDay = (d = new Date()) => {
  const z = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}

export const dayLabel = (iso: string) => {
  const today = isoDay()
  const y = new Date(); y.setDate(y.getDate() - 1)
  if (iso === today) return 'Today'
  if (iso === isoDay(y)) return 'Yesterday'
  const [Y, M, D] = iso.split('-').map(Number)
  const d = new Date(Y!, M! - 1, D!)
  return d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short', ...(Y !== new Date().getFullYear() ? { year: 'numeric' } : {}) })
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export const n = (v: unknown, d = 0) => {
  const x = typeof v === 'number' ? v : parseFloat(String(v))
  return Number.isFinite(x) ? x : d
}
