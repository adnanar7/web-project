import { api } from './api.js'

export function getTasks(filters = {}) {
  const queryParams = new URLSearchParams(filters)
  return api('/tasks?' + queryParams)
}

export function getTask(id) {
  return api('/tasks/' + id)
}

export function getMyTasks(page) {
  return api('/tasks/mine?page=' + page)
}

export function createTask(task) {
  return api('/tasks', 'POST', task)
}

export function updateTask(id, task) {
  return api('/tasks/' + id, 'PUT', task)
}

export function closeTask(id) {
  return api('/tasks/' + id + '/close', 'PATCH')
}

export function deleteTask(id) {
  return api('/tasks/' + id, 'DELETE')
}

export function applyForTask(id, fields) {
  return api('/tasks/' + id + '/claim', 'POST', fields)
}
