/**
 * Self-update from GitHub releases (Windows laptop).
 * Needs LK_UPDATE_REPO (owner/name) and LK_UPDATE_TOKEN (read-only token) in .env.
 * Downloads the newest build into .output-next and exits; windows\server-loop.bat swaps it in and restarts.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const root = () => process.cwd()
export const currentVersion = () => {
  const f = resolve(root(), '.output/version.txt')
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : 'local'
}
export const updatesEnabled = () => !!(process.env.LK_UPDATE_REPO && process.env.LK_UPDATE_TOKEN)

export const updateState = { checkedAt: '', latest: '', status: 'idle' as 'idle' | 'checking' | 'downloading' | 'restarting' | 'error', error: '' }

const gh = (path: string, accept = 'application/vnd.github+json') => fetch(`https://api.github.com${path}`, {
  headers: { Authorization: `Bearer ${process.env.LK_UPDATE_TOKEN}`, Accept: accept, 'User-Agent': 'lk-dashboard-updater', 'X-GitHub-Api-Version': '2022-11-28' },
  redirect: 'follow',
})

export async function checkForUpdate(apply = true) {
  if (!updatesEnabled() || updateState.status === 'downloading' || updateState.status === 'restarting') return updateState
  updateState.status = 'checking'; updateState.error = ''
  try {
    const r = await gh(`/repos/${process.env.LK_UPDATE_REPO}/releases/latest`)
    if (r.status === 404) throw new Error('No build published yet')
    if (!r.ok) throw new Error(`GitHub answered ${r.status}${r.status === 401 ? ' (check the update token)' : ''}`)
    const rel = await r.json() as { tag_name: string; assets: { name: string; url: string }[] }
    updateState.latest = rel.tag_name; updateState.checkedAt = new Date().toISOString()
    const cur = currentVersion()
    const newer = cur === 'local' || num(rel.tag_name.replace(/\D/g, '')) > num(cur.replace(/\D/g, ''))
    if (!newer || !apply) { updateState.status = 'idle'; return updateState }
    if (process.platform !== 'win32') throw new Error('Automatic install only runs on the Windows laptop')
    const asset = rel.assets.find(a => a.name.endsWith('.zip'))
    if (!asset) throw new Error('The build has no zip file')
    updateState.status = 'downloading'
    const dl = await gh(asset.url.replace('https://api.github.com', ''), 'application/octet-stream')
    if (!dl.ok) throw new Error(`Download failed (${dl.status})`)
    mkdirSync(resolve(root(), 'data'), { recursive: true })
    const zip = resolve(root(), 'data/update.zip'), next = resolve(root(), '.output-next')
    writeFileSync(zip, Buffer.from(await dl.arrayBuffer()))
    rmSync(next, { recursive: true, force: true })
    await run('powershell.exe', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zip}' -DestinationPath '${next}' -Force`], { timeout: 120_000 })
    rmSync(zip, { force: true })
    if (!existsSync(resolve(next, 'server/index.mjs'))) throw new Error('Downloaded build looks incomplete')
    updateState.status = 'restarting'
    console.log(`[update] ${cur} -> ${rel.tag_name}, restarting`)
    setTimeout(() => process.exit(0), 1500) // server-loop.bat swaps .output-next in and starts it
  } catch (e: any) {
    updateState.status = 'error'; updateState.error = String(e?.message || e).slice(0, 200)
    console.error('[update]', updateState.error)
  }
  return updateState
}
