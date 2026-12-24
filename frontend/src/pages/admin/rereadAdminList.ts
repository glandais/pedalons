import type { QueryClient, QueryKey } from '@tanstack/react-query'

/**
 * Reads an admin list again after one of its rows changed. Invalidating alone joins a first read
 * still on its way (a search or a page just asked for) rather than restarting it, and its answer,
 * from before the change, would keep a deleted row on screen (docs/LEDGER_*.md WEB-422).
 */
export async function rereadAdminList(queryClient: QueryClient, queryKey: QueryKey): Promise<void> {
  await queryClient.cancelQueries({ queryKey })
  await queryClient.invalidateQueries({ queryKey })
}
