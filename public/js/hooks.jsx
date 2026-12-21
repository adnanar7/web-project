import { createContext, useContext, useEffect, useState } from 'react'

export const Session = createContext(null)
export const useSession = () => useContext(Session)

// Call a service again when its inputs change or the user asks for a refresh.

export function useData(load, ...args) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState({})

  useEffect(() => {
    let cancelled = false
    async function init() {
      setResult({})
      if (!load) return
      try {
        const response = await load(...args)
        if (!cancelled) setResult(response)
      } catch (err) {
        if (!cancelled) setResult({ error: err.message })
      }
    }
    init()
    // Ignore an old response if the user changed the filter or left this page.
    return () => {
      cancelled = true
    }
  }, [load, version, ...args])

  function reload() {
    setVersion((v) => v + 1)
  }
  return { ...result, reload }
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(fn) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return {
    busy,
    run,
    error,
    alert: error && (
      <p className="error" role="alert">
        {error}
      </p>
    ),
  }
}
