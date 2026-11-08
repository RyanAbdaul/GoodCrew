import { useCallback } from 'react'
import { toast } from 'sonner'

export function useCopy() {
  return useCallback(async (value: string, label = 'Copied to clipboard') => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(label)
    } catch {
      toast.error('Clipboard access is blocked in this browser')
    }
  }, [])
}
