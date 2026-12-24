import { useCallback, useEffect, useRef } from 'react'
import { useQueryClient, type QueryKey } from '@tanstack/react-query'

/**
 * Drops a cached query once the caller's page is left, not before: removed while the page is still
 * mounted (the navigation is a transition), the next render would read it again — a 404 for what was
 * just erased (docs/LEDGER_*.md WEB-394).
 */
export function useRemoveQueryOnLeave() {
  const queryClient = useQueryClient()
  const pending = useRef<QueryKey | null>(null)

  useEffect(
    () => () => {
      if (pending.current) queryClient.removeQueries({ queryKey: pending.current })
    },
    [queryClient]
  )

  return useCallback((queryKey: QueryKey) => {
    pending.current = queryKey
  }, [])
}
