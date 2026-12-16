export default defineEventHandler(async e => {
  if (!authEnabled()) return { required: false, signedIn: true }
  const s = await lkSession(e)
  return { required: true, signedIn: !!s.data.ok }
})
