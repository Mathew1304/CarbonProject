// Validate req.body with a zod schema; replies 400 with the first problem in plain words.
export const body = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {})
  if (!result.success) return res.status(400).json({ error: result.error.issues[0]?.message || 'Invalid request.' })
  req.body = result.data
  next()
}
