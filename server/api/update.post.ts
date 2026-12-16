/** "Check for updates" button: installs a newer build if there is one. */
export default defineEventHandler(async () => ({ version: currentVersion(), updates: updatesEnabled(), ...(await checkForUpdate(true)) }))
