import { useEffect, useState } from 'react'
import { contractRequest } from './api'

export function useContractQuery(path, token, revision = 0) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    contractRequest(path, token, { signal: controller.signal })
      .then(data => setResult({ path, token, data }))
      .catch(error => {
        if (!controller.signal.aborted) setResult({ path, token, error })
      })
    return () => controller.abort()
  }, [path, token, revision])
  return result?.path === path && result.token === token ? result : { loading: true }
}
