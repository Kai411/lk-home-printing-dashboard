export default defineEventHandler(() => ({ version: currentVersion(), updates: updatesEnabled(), ...updateState }))
