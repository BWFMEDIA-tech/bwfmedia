/** Public totals never expose the underlying listener identities. */
export function countProfileListeners(rows: Array<{ user_id: string | null }>, artistId: string): number {
  return new Set(rows.flatMap(row => row.user_id && row.user_id !== artistId ? [row.user_id] : [])).size;
}
