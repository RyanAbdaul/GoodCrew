import { useEffect } from 'react'

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    const previous = document.title
    document.title = title ? `${title} · Code Crew` : 'Code Crew — Real Projects. Real Teams.'
    return () => {
      document.title = previous
    }
  }, [title])
}
