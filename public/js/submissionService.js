import { api } from './api.js'

export function getSubmissions(taskId, page, status) {
  let path = '/submissions/mine'
  if (taskId) path = '/tasks/' + taskId + '/submissions'
  const params = new URLSearchParams({ page })
  if (status) params.set('status', status)
  return api(path + '?' + params)
}

export function getSubmission(id) {
  return api('/submissions/' + id)
}

export function decideApplication(id, decision) {
  return api('/submissions/' + id + '/application', 'PATCH', { decision })
}

export function submitWork(id, work) {
  return api('/submissions/' + id + '/submit', 'PATCH', work)
}

export function withdrawClaim(id) {
  return api('/submissions/' + id + '/withdraw', 'PATCH')
}

export function reviewSubmission(id, review) {
  return api('/submissions/' + id + '/review', 'PATCH', review)
}
