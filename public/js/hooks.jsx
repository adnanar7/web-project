import { useSearchParams } from 'react-router-dom'
import { createContext, useContext, useEffect, useState } from 'react'

export const Session = createContext(null)
export const useSession = () => useContext(Session)

// Keep filters in the URL so Back and bookmarked searches work on both lists.
export function useFilters() {
  const [params, setParams] = useSearchParams()

  function applyFilters(changes) {
    const next = new URLSearchParams(params)
    next.delete('page') // A new search starts on page 1 unless a page was requested.
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    setParams(next)
  }

  function clearFilters() {
    setParams({})
  }

  return { params, applyFilters, clearFilters }
}

// Example: useData(getTask, id) runs getTask(id) again when the ID changes.
export function useData(load, ...args) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState({})

  useEffect(() => {
    let cancelled = false
    async function loadData() {
      setResult({})
      if (!load) return
      try {
        const response = await load(...args)
        if (!cancelled) setResult(response)
      } catch (err) {
        if (!cancelled) setResult({ error: err.message })
      }
    }
    loadData()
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
  async function run(action) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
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
