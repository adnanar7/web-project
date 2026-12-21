import { api } from './api.js'

export function getShortlist() {
  return api('/recruitment/shortlist')
}

export function updateShortlist(username, save) {
  return api('/recruitment/shortlist/' + username, save ? 'PUT' : 'DELETE')
}

export function getInvitations(page, status) {
  const params = new URLSearchParams({ page })
  if (status) params.set('status', status)
  return api('/recruitment/invitations?' + params)
}

export function sendInvitation(fields) {
  return api('/recruitment/invitations', 'POST', fields)
}

export function respondToInvitation(id, status) {
  return api('/recruitment/invitations/' + id, 'PATCH', { status })
}
