export interface LocalPage<T> {
  content: T[]
  /** 0-based page actually shown; clamped into range. */
  page: number
  totalPages: number
}

/**
 * Slices a full list into one page for endpoints that return plain arrays
 * (for example `GET /workspaces/explore`). Out-of-range pages clamp to the
 * nearest valid page so a stale `?page=` in the URL never shows an empty grid.
 */
export function paginate<T>(items: readonly T[], page: number, size: number): LocalPage<T> {
  const pageSize = Math.max(1, Math.floor(size))
  const totalPages = Math.ceil(items.length / pageSize)
  const lastPage = Math.max(0, totalPages - 1)
  const current = Math.min(Math.max(0, Math.floor(page) || 0), lastPage)
  const start = current * pageSize

  return {
    content: items.slice(start, start + pageSize),
    page: current,
    totalPages,
  }
}
