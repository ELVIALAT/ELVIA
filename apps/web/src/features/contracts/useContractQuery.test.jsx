// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'

const contractRequestMock = vi.fn()
vi.mock('./api', () => ({
  contractRequest: (...args) => contractRequestMock(...args),
}))

import { useContractQuery } from './useContractQuery'

describe('useContractQuery — recarga sin perder datos visibles', () => {
  beforeEach(() => {
    contractRequestMock.mockReset()
  })

  it('mantiene data previa y expone refreshing=true al incrementar revision', async () => {
    let resolveSecond
    contractRequestMock
      .mockResolvedValueOnce({ seat_count: 50, activated: 1 })
      .mockImplementationOnce(() => new Promise((res) => { resolveSecond = res }))

    const { result, rerender } = renderHook(
      ({ rev }) => useContractQuery('hr', 'tok-123', rev),
      { initialProps: { rev: 0 } }
    )

    expect(result.current.loading).toBe(true)

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.data).toEqual({ seat_count: 50, activated: 1 })
    expect(result.current.refreshing).toBe(false)

    rerender({ rev: 1 })

    await waitFor(() => expect(result.current.refreshing).toBe(true))
    expect(result.current.loading).toBe(false)
    expect(result.current.data).toEqual({ seat_count: 50, activated: 1 })

    resolveSecond({ seat_count: 50, activated: 2 })

    await waitFor(() => expect(result.current.refreshing).toBe(false))
    expect(result.current.data).toEqual({ seat_count: 50, activated: 2 })
    expect(contractRequestMock).toHaveBeenCalledTimes(2)
  })
})
