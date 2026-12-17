const s = (v: unknown, max = 200) => String(v ?? '').slice(0, max)

export function cleanItems(b: any) {
  const name = s(b.name).trim()
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Name is required' })
  return {
    id: s(b.id, 60), name, unit: s(b.unit || 'sheet', 30) || 'sheet',
    packSize: Math.max(1, num(b.packSize, 1)), packCost: Math.max(0, num(b.packCost)),
    stock: round3(num(b.stock)), lowAt: Math.max(0, num(b.lowAt)),
  }
}
export function cleanServices(b: any) {
  const name = s(b.name).trim()
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Name is required' })
  return {
    id: s(b.id, 60), name, category: s(b.category, 60).trim(), price: Math.max(0, num(b.price)), inkCost: Math.max(0, num(b.inkCost)),
    inkUse: { mode: ['none', 'text', 'colour', 'photo', 'manual'].includes(b?.inkUse?.mode) ? b.inkUse.mode : (num(b.inkCost) > 0 ? 'manual' : 'none'), size: Math.min(20, Math.max(0, num(b?.inkUse?.size, 1))) },
    materials: (Array.isArray(b.materials) ? b.materials : []).filter((m: any) => m && m.itemId && num(m.qty) > 0).map((m: any) => ({ itemId: s(m.itemId, 60), qty: num(m.qty) })),
  }
}
export function cleanPrinters(b: any) {
  const name = s(b.name).trim() || 'Printer'
  return {
    id: s(b.id, 60), name, checkedAt: s(b.checkedAt, 40),
    ipp: s(b.ipp, 300).trim(), model: s(b.model, 120), online: b.online === true ? true : b.online === false ? false : null,
    state: s(b.state, 20), reasons: Array.isArray(b.reasons) ? b.reasons.slice(0, 10).map((r: any) => s(r, 80)) : [],
    lastError: s(b.lastError, 200), lastPoll: s(b.lastPoll, 40), levelsReported: !!b.levelsReported, usedSince: s(b.usedSince, 40),
    tanks: tidyTanks((Array.isArray(b.tanks) ? b.tanks : []).map((t: any) => ({
      id: s(t.id || newId(), 60), colour: s(t.colour, 40) || 'Ink', level: Math.min(100, Math.max(0, num(t.level))), lowAt: Math.min(100, Math.max(0, num(t.lowAt, 20))),
      inkItemId: t.inkItemId ? s(t.inkItemId, 60) : null, auto: !!t.auto,
      bottleCost: Math.max(0, num(t.bottleCost)), yield: Math.max(0, num(t.yield)), usedPct: Math.max(0, num(t.usedPct)),
    }))),
  }
}
