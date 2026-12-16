/** Load settings from .env next to package.json (production builds don't do this by themselves). */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
export default defineNitroPlugin(() => {
  const f = resolve(process.cwd(), '.env')
  if (!existsSync(f)) return
  for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (!m || process.env[m[1]!] !== undefined) continue
    process.env[m[1]!] = m[2]!.replace(/^(['"])(.*)\1$/, '$2')
  }
})
