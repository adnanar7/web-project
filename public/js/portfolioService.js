import { api } from './api.js'

export function getPortfolio(username, page) {
  return api('/portfolios/' + username + '?page=' + page + '&limit=6')
}

export function getEntry(id) {
  return api('/portfolios/entries/' + id)
}

export function updateVisibility(id, isPublic) {
  return api('/portfolios/entries/' + id + '/visibility', 'PATCH', { isPublic })
}
