<script setup lang="ts">
const emit = defineEmits<{ done: [] }>()
const pw = ref(''), err = ref(''), busy = ref(false)
async function submit() {
  if (!pw.value || busy.value) return
  busy.value = true; err.value = ''
  try { await $fetch('/api/auth/login', { method: 'POST', body: { password: pw.value } }); emit('done') }
  catch (e: any) { err.value = e?.data?.statusMessage || e?.statusMessage || 'Could not sign in' }
  finally { busy.value = false }
}
</script>
<template>
  <div class="wrap">
    <form class="card box" @submit.prevent="submit">
      <div class="logo" aria-hidden="true">LK</div>
      <div><h1>LK Home Printing</h1><p class="ink2">Sign in to the dashboard</p></div>
      <label class="field"><span>Password</span><input v-model="pw" class="input" type="password" autocomplete="current-password" autofocus required></label>
      <p v-if="err" class="err" role="alert">{{ err }}</p>
      <button class="btn btn-primary" type="submit" :disabled="busy || !pw">Sign in</button>
    </form>
  </div>
</template>
<style scoped>
.wrap { min-height: 100dvh; display: grid; place-items: center; padding: 24px 16px; }
.box { width: 100%; max-width: 360px; padding: 24px; display: grid; gap: 16px; }
.logo { width: 36px; height: 36px; border-radius: 9px; background: var(--ink); color: var(--bg); display: grid; place-items: center; font-weight: 700; font-size: 13px; }
h1 { font-size: 18px; }
.err { color: var(--danger); font-size: 12.5px; font-weight: 550; }
</style>
