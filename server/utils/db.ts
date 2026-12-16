/**
 * Local database. A SQLite file through libSQL, at data/lk.db by default.
 * Set LK_DB_URL to use another file (file:/path/to/shop.db).
 * Collections are stored as JSON documents, one row per record.
 */
import { createClient, type Client, type InStatement } from '@libsql/client'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

export const TABLES = ['items', 'services', 'orders', 'printers', 'restocks'] as const
export type Table = typeof TABLES[number]

let client: Client | null = null
let ready: Promise<void> | null = null

function url() {
  const u = process.env.LK_DB_URL
  if (u) return u
  const file = resolve(process.cwd(), 'data/lk.db')
  mkdirSync(dirname(file), { recursive: true })
  return 'file:' + file
}

export async function db(): Promise<Client> {
  if (!client) client = createClient({ url: url(), authToken: process.env.LK_DB_TOKEN })
  if (!ready) ready = migrate(client)
  await ready
  return client
}

async function migrate(c: Client) {
  await c.batch([
    ...TABLES.map(t => `CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, data TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)`),
    `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  ], 'write')
  const r = await c.execute(`SELECT v FROM meta WHERE k = 'seeded'`)
  if (!r.rows.length) {
    const s = seed()
    await c.batch([
      ...TABLES.flatMap(t => (s[t] as { id: string }[]).map((row, i) => put(t, row, i))),
      { sql: `INSERT INTO meta (k, v) VALUES ('seeded', '1'), ('nextNo', '1')`, args: [] },
    ], 'write')
  }
}

export function put(t: Table, row: { id: string }, pos = 0): InStatement {
  return { sql: `INSERT INTO ${t} (id, data, pos, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`, args: [row.id, JSON.stringify(row), pos, Date.now()] }
}
export function del(t: Table, id: string): InStatement {
  return { sql: `DELETE FROM ${t} WHERE id = ?`, args: [id] }
}

export async function all<T>(t: Table): Promise<T[]> {
  const c = await db()
  const order = t === 'orders' || t === 'restocks' ? 'updated_at DESC' : 'pos, rowid'
  const r = await c.execute(`SELECT data FROM ${t} ORDER BY ${order}`)
  const rows = r.rows.map(x => JSON.parse(String(x.data)) as T)
  if (t === 'orders') (rows as any[]).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.no - a.no)
  if (t === 'restocks') (rows as any[]).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.at || 0) - (a.at || 0))
  return rows
}

export async function one<T>(t: Table, id: string): Promise<T | null> {
  const c = await db()
  const r = await c.execute({ sql: `SELECT data FROM ${t} WHERE id = ?`, args: [id] })
  return r.rows.length ? JSON.parse(String(r.rows[0]!.data)) as T : null
}

export async function meta(k: string): Promise<string | null> {
  const c = await db()
  const r = await c.execute({ sql: `SELECT v FROM meta WHERE k = ?`, args: [k] })
  return r.rows.length ? String(r.rows[0]!.v) : null
}
export function setMeta(k: string, v: string): InStatement {
  return { sql: `INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`, args: [k, v] }
}

function seed() {
  const items = [
    { id: 'a4-80', name: 'A4 80gsm', unit: 'sheet', packSize: 500, packCost: 0, stock: 0, lowAt: 100 },
    { id: 'a4-230', name: 'A4 230gsm', unit: 'sheet', packSize: 100, packCost: 0, stock: 0, lowAt: 20 },
    { id: 'a4-180p', name: 'A4 180gsm photo paper', unit: 'sheet', packSize: 20, packCost: 0, stock: 0, lowAt: 10 },
    { id: '4r-230p', name: '4R Photo Paper 230gsm', unit: 'sheet', packSize: 100, packCost: 0, stock: 0, lowAt: 20 },
  ]
  const services = [
    { id: 'id-std', name: 'ID photo, Standard (4 pcs)', category: 'ID photo', price: 15, inkCost: 0, inkUse: { mode: 'photo', size: 0.25 }, materials: [{ itemId: '4r-230p', qty: 1 }] },
    { id: 'id-dbl', name: 'ID photo, Double (8 pcs)', category: 'ID photo', price: 25, inkCost: 0, inkUse: { mode: 'photo', size: 0.25 }, materials: [{ itemId: '4r-230p', qty: 1 }] },
  ]
  // Brother DCP-T530DW: BTD60BK black (about 6,500 pages), BT5000 C/M/Y (about 5,000 pages). Prices are typical Malaysian prices; edit to what you pay.
  const tank = (colour: string) => ({ id: 'p1-' + colour.toLowerCase(), colour, level: 100, lowAt: 20, inkItemId: null, bottleCost: colour === 'Black' ? 49 : 43, yield: colour === 'Black' ? 6500 : 5000, usedPct: 0 })
  const printers = [{ id: 'p1', name: 'Brother DCP-T530DW', ipp: '', checkedAt: '', tanks: ['Black', 'Cyan', 'Magenta', 'Yellow'].map(tank) }]
  return { items, services, printers, orders: [], restocks: [] } as Record<Table, { id: string }[]>
}
