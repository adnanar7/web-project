import { publicUser } from '../middleware/requireAuth.js'

export function getCurrentUser(req, res) {
  res.json({ success: true, data: publicUser(req.user) })
}
