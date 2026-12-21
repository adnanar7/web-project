export async function api(path, method = 'GET', body) {
  const res = await fetch('/api/v1' + path, {
    method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const result = await res.json()
  if (!res.ok) {
    if (res.status === 429) {
      const seconds = Number(res.headers.get('Retry-After'))
      if (Number.isFinite(seconds) && seconds > 0) {
        const retryAt = new Date(Date.now() + seconds * 1000).toLocaleTimeString()
        const reason = path === '/auth/login' ? 'Login temporarily paused.' : 'Too many requests.'
        throw Error(reason + ' Try again at ' + retryAt + '.')
      }
    }
    if (res.status === 401 && !['/auth/login', '/auth/change-password', '/auth/me'].includes(path))
      window.dispatchEvent(new Event('session-expired'))
    throw Error(result.error || 'Please try again')
  }
  return result
}
