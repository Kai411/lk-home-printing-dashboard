/** Ask each printer that has a network address for its ink levels and save them. */
export async function checkPrinter(p: any) {
  if (!p?.ipp) return p
  const now = new Date().toISOString()
  try {
    const r = await queryPrinter(p.ipp)
    p.online = true; p.state = r.state; p.reasons = r.reasons; p.model = r.model || p.model || ''; p.lastError = ''
    const ink = r.markers.filter(m => !m.type || /ink|toner/i.test(m.type) || m.level != null)
    if (ink.length && ink.some(m => m.level != null)) {
      for (const m of ink) {
        const colour = colourOf(m.name)
        const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
        let t = p.tanks.find((t: any) => same(t.colour, colour)) || p.tanks.find((t: any) => same(t.colour, m.name))
        if (t && !same(t.colour, colour)) t.colour = colour // tidy short names like "M" into "Magenta"
        if (!t) { t = { id: newId(), colour, level: 100, lowAt: 20, inkItemId: null }; p.tanks.push(t) }
        if (m.level != null) {
          // Count ink used between checks (a rise means the tank was refilled, so nothing is counted)
          if (t.auto && typeof t.level === 'number' && m.level < t.level && t.level - m.level < 30) t.usedPct = Math.round(((t.usedPct || 0) + (t.level - m.level)) * 10) / 10
          t.level = m.level
        }
        if (m.low != null && m.low > 0) t.lowAt = m.low
        t.auto = true
      }
      p.levelsReported = true
      if (!p.usedSince) p.usedSince = now
    } else p.levelsReported = false
    p.checkedAt = now
  } catch (e: any) {
    p.online = false; p.lastError = friendlyError(e)
  }
  p.lastPoll = now
  const c = await db(); await c.execute(put('printers', p))
  return p
}

export async function checkAllPrinters() {
  for (const p of await all<any>('printers')) if (p.ipp) await checkPrinter(p)
}
