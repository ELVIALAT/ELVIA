import { useEffect, useState } from 'react'
import { contractRequest } from './api'

export function useContractQuery(path, token, revision = 0) {
  const [result, setResult] = useState(null)
  const [fetching, setFetching] = useState(false)
  useEffect(() => {
    if (!token) {
      setFetching(false)
      return
    }
    const controller = new AbortController()
    setFetching(true)
    contractRequest(path, token, { signal: controller.signal })
      .then(data => setResult({ path, token, data }))
      .catch(error => {
        if (!controller.signal.aborted) setResult({ path, token, error })
      })
      .finally(() => {
        if (!controller.signal.aborted) setFetching(false)
      })
    return () => {
      controller.abort()
      setFetching(false)
    }
  }, [path, token, revision])
  return result?.path === path && result.token === token
    ? { ...result, loading: false, refreshing: fetching }
    : { loading: true, refreshing: false }
}
