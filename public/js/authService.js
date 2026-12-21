import { api } from './api.js'

export async function checkAuth() {
  try {
    const result = await api('/auth/me')
    return result.data
  } catch {
    return null
  }
}

export function loginUser(fields) {
  return api('/auth/login', 'POST', fields)
}

export function registerUser(fields) {
  return api('/auth/register', 'POST', fields)
}

export function logoutUser() {
  return api('/auth/logout', 'POST')
}

export function changePassword(fields) {
  return api('/auth/change-password', 'PATCH', fields)
}
