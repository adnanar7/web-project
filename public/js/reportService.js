import { api } from './api.js'

export function createReport(fields) {
  return api('/reports', 'POST', fields)
}

export function getReports(page, status) {
  if (status) return api('/admin/reports?status=' + status + '&page=' + page)
  return api('/reports/mine?page=' + page)
}

export function resolveReport(id, fields) {
  return api('/admin/reports/' + id, 'PATCH', fields)
}
