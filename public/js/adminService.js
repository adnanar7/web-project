import { api } from './api.js'

export function getStats() {
  return api('/admin/stats')
}

export function getUsers(page, filters) {
  return api('/admin/users?page=' + page + '&' + filters)
}

export function verifyPoster(id, fields) {
  return api('/admin/users/' + id + '/verify', 'PATCH', fields)
}

export function setUserStatus(id, fields) {
  return api('/admin/users/' + id + '/status', 'PATCH', fields)
}

export function removeTask(id) {
  return api('/admin/tasks/' + id, 'DELETE')
}
