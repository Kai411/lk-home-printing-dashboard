/** Try a printer address without saving: used by the setup form. */
export default defineEventHandler(async e => {
  const { ipp } = await readBody(e)
  if (!ipp) throw createError({ statusCode: 400, statusMessage: 'Enter the printer address' })
  try { return await queryPrinter(String(ipp)) }
  catch (err: any) { throw createError({ statusCode: 502, statusMessage: friendlyError(err) }) }
})
