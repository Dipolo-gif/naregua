import { useCallback, useEffect, useRef, useState } from 'react'
import { errMsg } from './supabase'

/** Busca assíncrona com proteção contra resposta de request antigo chegar depois. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[], enabled = true) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState<string | null>(null)
  const gen = useRef(0)
  const fnRef = useRef(fn)
  fnRef.current = fn

  const run = useCallback(async () => {
    const my = ++gen.current
    setLoading(true)
    setError(null)
    try {
      const r = await fnRef.current()
      if (gen.current === my) setData(r)
    } catch (e) {
      if (gen.current === my) setError(errMsg(e))
    } finally {
      if (gen.current === my) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }
    void run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled])

  return { data, loading, error, reload: run, setData }
}
