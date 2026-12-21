import { api } from './api.js'

export function getUser(username) {
  return api('/users/' + username)
}

export function updateProfile(fields) {
  return api('/users/me', 'PUT', fields)
}

export function deactivateAccount() {
  return api('/users/me', 'DELETE')
}
