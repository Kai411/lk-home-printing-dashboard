<script setup lang="ts">
import { stockState } from '~/composables/useShop'
const route = useRoute()
const { data, restore } = useShop()
const { openNew } = useOrderModal()
const { toast } = useToast()
const drawer = ref(false)
const auth = useState<{ required: boolean; signedIn: boolean; checked: boolean }>('auth')
const ver = ref<{ version: string; updates: boolean; status: string; latest: string; error: string } | null>(null)
onMounted(async () => { try { ver.value = await $fetch('/api/version') } catch {} })
async function checkUpdate() {
  try {
    ver.value = await $fetch('/api/update', { method: 'POST' })
    if (ver.value!.status === 'restarting') { toast('Installing the new version. The page will reload in a few seconds.'); setTimeout(() => location.reload(), 12000) }
    else if (ver.value!.status === 'error') toast(ver.value!.error, 'warn')
    else toast('You have the latest version')
  } catch { toast('Could not check for updates', 'danger') }
}
async function signOut() { await $fetch('/api/auth/logout', { method: 'POST' }); auth.value.signedIn = false }
watch(() => route.fullPath, () => { drawer.value = false })

const lowStock = computed(() => data.value.items.filter(i => stockState(i) !== 'ok').length)
const lowInk = computed(() => data.value.printers.reduce((s, p) => s + p.tanks.filter(t => t.level <= t.lowAt).length, 0))

const nav = computed(() => [
  { group: 'Shop', links: [
    { to: '/', label: 'Home', icon: 'home' },
    { to: '/orders', label: 'Orders', icon: 'orders' },
    { to: '/menu', label: 'Price menu', icon: 'menu' },
    { to: '/inventory', label: 'Inventory', icon: 'box', count: lowStock.value },
    { to: '/printers', label: 'Printers', icon: 'printer', count: lowInk.value },
  ] },
  { group: '4R print tools', links: [
    { to: '/tools/id-photo', label: 'ID photo', icon: 'id' },
    { to: '/tools/photo-mix', label: 'Photo mix', icon: 'grid' },
  ] },
])
const isOn = (to: string) => (to === '/' ? route.path === '/' : route.path.startsWith(to))

const fileIn = ref<HTMLInputElement | null>(null)
// Restoring replaces everything, so it asks first in a small modal
const confirmRestore = ref(false)
const pending = ref<File | null>(null)
function pickRestore() { fileIn.value?.click() }
function chosen() { pending.value = fileIn.value?.files?.[0] || null; if (pending.value) confirmRestore.value = true }
async function doRestore() {
  const f = pending.value; confirmRestore.value = false; pending.value = null
  if (!f) return
  try { await restore(JSON.parse(await f.text())); toast('Backup restored') }
  catch (e: any) { toast(e?.statusMessage || e?.data?.statusMessage || 'That file is not a valid backup', 'danger') }
  if (fileIn.value) fileIn.value.value = ''
}
</script>

<template>
  <div class="shell">
    <header class="topbar">
      <button class="btn btn-ghost btn-icon" type="button" aria-label="Open menu" @click="drawer = true"><Icon name="burger" /></button>
      <span class="brand-sm">LK Home Printing</span>
      <button class="btn btn-primary btn-sm" type="button" @click="openNew()"><Icon name="plus" />Order</button>
    </header>

    <Transition name="scrim"><div v-if="drawer" class="scrim" @click="drawer = false" /></Transition>
    <aside class="side" :class="{ open: drawer }">
      <div class="brand">
        <div class="logo" aria-hidden="true">LK</div>
        <div><div class="name">LK Home Printing</div><div class="small">Sales and stock</div></div>
      </div>
      <button class="btn btn-primary new" type="button" @click="openNew()"><Icon name="plus" />New order</button>
      <nav>
        <div v-for="g in nav" :key="g.group" class="group">
          <div class="eyebrow">{{ g.group }}</div>
          <NuxtLink v-for="l in g.links" :key="l.to" :to="l.to" class="link" :class="{ on: isOn(l.to) }" :aria-current="isOn(l.to) ? 'page' : undefined">
            <Icon :name="l.icon" /><span>{{ l.label }}</span>
            <span v-if="'count' in l && l.count" class="warnc" :title="`${l.count} need attention`">{{ l.count }}</span>
          </NuxtLink>
        </div>
      </nav>
      <div class="foot">
        <div class="eyebrow">Backup</div>
        <a class="link" href="/api/backup" download><Icon name="download" /><span>Download backup</span></a>
        <button class="link" type="button" @click="pickRestore"><Icon name="upload" /><span>Restore backup</span></button>
        <button v-if="auth.required" class="link" type="button" @click="signOut"><Icon name="x" /><span>Sign out</span></button>
        <div v-if="ver" class="ver small">
          <span>{{ ver.version === 'local' ? 'Local build' : ver.version.replace('build-', 'Version ') }}</span>
          <button v-if="ver.updates" class="linkbtn" type="button" @click="checkUpdate">Check for updates</button>
        </div>
        <input ref="fileIn" type="file" accept="application/json,.json" hidden @change="chosen">
      </div>
    </aside>

    <main class="main"><slot /></main>

    <Modal :open="confirmRestore" title="Restore this backup?" :width="420" @close="confirmRestore = false; pending = null">
      <p class="ink2">Everything in the dashboard now (orders, stock, price menu, printers) will be replaced with what is in <b>{{ pending?.name }}</b>. Download a backup first if you might need the current data.</p>
      <template #footer>
        <button class="btn btn-ghost" type="button" @click="confirmRestore = false; pending = null">Cancel</button>
        <button class="btn btn-primary btn-danger-fill" type="button" @click="doRestore">Replace and restore</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.shell { display: grid; grid-template-columns: 248px minmax(0, 1fr); min-height: 100dvh; }
.side { position: sticky; top: 0; height: 100dvh; overflow-y: auto; background: var(--bg); border-right: 1px solid var(--line); padding: 16px 12px; display: flex; flex-direction: column; gap: 16px; }
.brand { display: flex; gap: 10px; align-items: center; padding: 4px 8px; }
.logo { width: 32px; height: 32px; border-radius: 8px; background: var(--ink); color: var(--bg); display: grid; place-items: center; font-weight: 700; font-size: 12.5px; letter-spacing: 0.02em; flex: none; }
.name { font-weight: 650; font-size: 14px; line-height: 1.2; }
.new { width: 100%; }
nav { display: grid; gap: 16px; }
.group { display: grid; gap: 2px; }
.group .eyebrow, .foot .eyebrow { padding: 0 10px 6px; }
.link { display: flex; align-items: center; gap: 10px; height: 32px; padding: 0 10px; border-radius: 7px; color: var(--ink-2); font-size: 13.5px; font-weight: 500; text-decoration: none; border: 0; background: none; width: 100%; cursor: pointer; text-align: left; transition: background-color 120ms ease, color 120ms ease; }
.link svg { width: 16px; height: 16px; flex: none; }
.link span:first-of-type { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.link.on { background: var(--surface-3); color: var(--ink); }
@media (hover: hover) and (pointer: fine) { .link:not(.on):hover { background: var(--surface-2); } }
.warnc { display: inline-grid; place-items: center; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 99px; font-size: 11.5px; font-weight: 650; color: color-mix(in oklch, var(--st-warn) 80%, var(--ink)); background: color-mix(in oklch, var(--st-warn) 14%, transparent); border: 1px solid color-mix(in oklch, var(--st-warn) 45%, transparent); }
.foot { margin-top: auto; display: grid; gap: 2px; padding-top: 12px; border-top: 1px solid var(--line); }
.main { min-width: 0; }
.ver { display: flex; gap: 8px; align-items: center; justify-content: space-between; padding: 8px 10px 0; }
.linkbtn { border: 0; background: none; padding: 0; color: var(--ink-2); font-size: 12px; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
.topbar { display: none; }
.scrim { display: none; }
.btn-danger-fill { background: var(--danger); border-color: var(--danger); color: oklch(99% 0 0); }

@media (max-width: 900px) {
  .shell { grid-template-columns: minmax(0, 1fr); }
  .topbar { display: flex; position: sticky; top: 0; z-index: 30; align-items: center; gap: 8px; height: 52px; padding: 0 12px; background: var(--bg); border-bottom: 1px solid var(--line); }
  .brand-sm { flex: 1; font-weight: 650; }
  .side { position: fixed; z-index: 45; left: 0; top: 0; width: 272px; box-shadow: var(--shadow-3); transform: translateX(-100%); transition: transform 320ms var(--ease-drawer); visibility: hidden; }
  .side.open { transform: none; visibility: visible; }
  .scrim { display: block; position: fixed; inset: 0; z-index: 40; background: var(--scrim); }
  .scrim-enter-active { transition: opacity 200ms ease; } .scrim-leave-active { transition: opacity 150ms ease; }
  .scrim-enter-from, .scrim-leave-to { opacity: 0; }
}
@media (max-width: 900px) and (prefers-reduced-motion: no-preference) { .side:not(.open) { transition: transform 220ms var(--ease-drawer), visibility 0s 220ms; } }
</style>
