/**
 * Minimal IPP client: asks a network printer for its ink (marker) levels and state.
 * Works with most Wi-Fi/Ethernet printers that support IPP / AirPrint / Mopria.
 */
import http from 'node:http'
import https from 'node:https'

export interface PrinterReport {
  model: string; state: 'idle' | 'printing' | 'stopped' | 'unknown'; reasons: string[]
  markers: { name: string; level: number | null; low: number | null; color: string; type: string }[]
}

const ATTRS = ['marker-names', 'marker-levels', 'marker-colors', 'marker-low-levels', 'marker-types', 'printer-state', 'printer-state-reasons', 'printer-make-and-model']

function attr(tag: number, name: string, value: Buffer | string) {
  const n = Buffer.from(name), v = typeof value === 'string' ? Buffer.from(value) : value
  const b = Buffer.alloc(1 + 2 + n.length + 2 + v.length)
  b[0] = tag; b.writeUInt16BE(n.length, 1); n.copy(b, 3); b.writeUInt16BE(v.length, 3 + n.length); v.copy(b, 5 + n.length)
  return b
}

function request(uri: string) {
  const head = Buffer.from([0x02, 0x00, 0x00, 0x0b, 0, 0, 0, 1, 0x01])
  return Buffer.concat([
    head,
    attr(0x47, 'attributes-charset', 'utf-8'),
    attr(0x48, 'attributes-natural-language', 'en'),
    attr(0x45, 'printer-uri', uri),
    ...ATTRS.map((a, i) => attr(0x44, i ? '' : 'requested-attributes', a)),
    Buffer.from([0x03]),
  ])
}

export function parseIpp(buf: Buffer) {
  const out: Record<string, (string | number | boolean)[]> = {}
  const status = buf.readUInt16BE(2)
  let i = 8, last = ''
  while (i < buf.length) {
    const tag = buf[i++]!
    if (tag === 0x03) break
    if (tag < 0x10) continue // group delimiter
    const nl = buf.readUInt16BE(i); i += 2
    const name = buf.subarray(i, i + nl).toString(); i += nl
    const vl = buf.readUInt16BE(i); i += 2
    const raw = buf.subarray(i, i + vl); i += vl
    const key = name || last; last = key
    let v: string | number | boolean
    if ((tag === 0x21 || tag === 0x23) && vl === 4) v = raw.readInt32BE(0)
    else if (tag === 0x22) v = raw[0] === 1
    else v = raw.toString()
    ;(out[key] ||= []).push(v)
  }
  return { status, attrs: out }
}

/** Accepts ipp://host/ipp/print, ipps://..., http(s)://host:631/..., or a bare IP / host name. */
export function normaliseUri(input: string) {
  let s = input.trim()
  if (!/^[a-z]+:\/\//i.test(s)) s = `ipp://${s}/ipp/print`
  const u = new URL(s)
  const secure = u.protocol === 'ipps:' || u.protocol === 'https:'
  const port = u.port || (u.protocol === 'http:' ? '80' : u.protocol === 'https:' ? '443' : '631')
  return { ippUri: `${secure ? 'ipps' : 'ipp'}://${u.hostname}:${port}${u.pathname || '/ipp/print'}`, secure, host: u.hostname, port: Number(port), path: u.pathname || '/ipp/print' }
}

/**
 * Query a printer. A bare IP or host name tries the usual IPP paths
 * (AirPrint/Mopria "/ipp/print", Brother "/ipp/port1", generic "/ipp").
 */
export async function queryPrinter(input: string, timeoutMs = 8000): Promise<PrinterReport> {
  const bare = !/^[a-z]+:\/\//i.test(input.trim()) && !input.includes('/')
  if (!bare) return queryOnce(input, timeoutMs)
  let last: unknown
  for (const path of ['/ipp/print', '/ipp/port1', '/ipp']) {
    try { return await queryOnce(`ipp://${input.trim()}${path}`, timeoutMs) }
    catch (e: any) { last = e; if (/did not answer|ECONNREFUSED|EHOSTUNREACH|ENETUNREACH/.test(String(e?.message || e?.code))) break }
  }
  throw last
}

function queryOnce(input: string, timeoutMs: number): Promise<PrinterReport> {
  const t = normaliseUri(input), body = request(t.ippUri)
  return new Promise((resolve, reject) => {
    const req = (t.secure ? https : http).request({
      host: t.host, port: t.port, path: t.path, method: 'POST', timeout: timeoutMs,
      headers: { 'Content-Type': 'application/ipp', 'Content-Length': body.length },
      ...(t.secure ? { rejectUnauthorized: false } : {}), // printers use self-signed certificates
    }, res => {
      const chunks: Buffer[] = []
      res.on('data', c => chunks.push(c))
      res.on('end', () => {
        try {
          if (res.statusCode !== 200) throw new Error(`Printer answered HTTP ${res.statusCode}`)
          const { status, attrs } = parseIpp(Buffer.concat(chunks))
          if (status >= 0x0400) throw new Error(`Printer refused the request (IPP status 0x${status.toString(16)})`)
          const names = (attrs['marker-names'] || []).map(String)
          const markers = names.map((name, k) => {
            const lv = attrs['marker-levels']?.[k], lo = attrs['marker-low-levels']?.[k]
            return {
              name, level: typeof lv === 'number' && lv >= 0 ? Math.min(100, lv) : null,
              low: typeof lo === 'number' && lo >= 0 ? lo : null,
              color: String(attrs['marker-colors']?.[k] || ''), type: String(attrs['marker-types']?.[k] || ''),
            }
          })
          const st = attrs['printer-state']?.[0]
          resolve({
            model: String(attrs['printer-make-and-model']?.[0] || ''),
            state: st === 3 ? 'idle' : st === 4 ? 'printing' : st === 5 ? 'stopped' : 'unknown',
            reasons: (attrs['printer-state-reasons'] || []).map(String).filter(r => r !== 'none'),
            markers,
          })
        } catch (e) { reject(e) }
      })
    })
    req.on('timeout', () => req.destroy(new Error('Printer did not answer (is it switched on and on the same network?)')))
    req.on('error', reject)
    req.end(body)
  })
}

/** Plain-language colour name from an IPP marker name like "Black ink" or "Cyan Cartridge". */
export function friendlyError(e: any) {
  const m = String(e?.message || e)
  if (/ECONNREFUSED/.test(m)) return 'Nothing answered at that address. Check the printer IP, and that IPP is on in the printer web settings.'
  if (/EHOSTUNREACH|ENETUNREACH|did not answer|ETIMEDOUT/.test(m)) return 'The printer did not answer. Is it switched on and on the same Wi-Fi as the laptop?'
  if (/ENOTFOUND/.test(m)) return 'That printer name was not found on the network. Try its IP address instead.'
  if (/HTTP 404/.test(m)) return 'The printer answered, but not at that IPP path. Try just the IP address.'
  return m.slice(0, 200)
}

export function colourOf(name: string) {
  const s = name.toLowerCase()
  for (const c of ['photo black', 'matte black', 'light cyan', 'light magenta', 'black', 'cyan', 'magenta', 'yellow', 'grey', 'gray', 'red', 'blue', 'green'])
    if (s.includes(c)) return c.replace(/\b\w/g, m => m.toUpperCase())
  // Brother and others often report just a letter: C, M, Y, K/BK (also LC/LM)
  const short: Record<string, string> = { k: 'Black', bk: 'Black', c: 'Cyan', m: 'Magenta', y: 'Yellow', lc: 'Light Cyan', lm: 'Light Magenta' }
  const bare = s.replace(/\s*(ink|cartridge|toner|tank|bottle)s?\b/g, '').replace(/[^a-z]/g, '')
  if (short[bare]) return short[bare]
  if (/\bbk\b|\bk\b/.test(s)) return 'Black'
  return name.replace(/\s*(ink|cartridge|toner|tank)s?\b/gi, '').trim() || name
}

/** Give every tank a full colour name and merge duplicates (e.g. a "Magenta" set up by hand and an "M" from the printer). */
export function tidyTanks(tanks: any[]) {
  const out: any[] = []
  for (const t of tanks) {
    t.colour = colourOf(String(t.colour || 'Ink'))
    const same = out.find(o => o.colour.toLowerCase() === t.colour.toLowerCase())
    if (!same) { out.push(t); continue }
    // Keep the hand-set prices and links, take the printer's live reading
    if (t.auto && !same.auto) { same.level = t.level; same.auto = true; same.lowAt = t.lowAt; same.usedPct = (same.usedPct || 0) + (t.usedPct || 0) }
    for (const k of ['bottleCost', 'yield', 'inkItemId']) if (!same[k] && t[k]) same[k] = t[k]
  }
  const order = ['black', 'cyan', 'magenta', 'yellow']
  const rank = (c: string) => { const i = order.indexOf(c.toLowerCase()); return i < 0 ? 9 : i }
  return out.sort((a, b) => rank(a.colour) - rank(b.colour))
}
