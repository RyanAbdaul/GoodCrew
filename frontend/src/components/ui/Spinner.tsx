import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'

export function Spinner({ className }: { className?: string }) {
  return <Loader2 aria-hidden="true" className={cn('size-4 animate-spin', className)} />
}

export function BootSplash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-canvas px-6">
      <div className="flex flex-col items-center gap-4">
        <img
          src="/brand/logo-icon.svg"
          alt="Code Crew"
          width={54}
          height={64}
          className="animate-[cc-float_2.4s_ease-in-out_infinite]"
        />
        <div className="text-center">
          <p className="text-sm font-semibold text-ink">Code Crew</p>
          <p className="mt-1 text-xs text-muted">Getting your crew ready…</p>
        </div>
      </div>
      <div className="h-1.5 w-44 overflow-hidden rounded-full bg-primary-soft">
        <div className="cc-shimmer h-full w-1/2 rounded-full" />
      </div>
    </div>
  )
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <Spinner className="size-6 text-primary" />
        <p className="text-sm text-muted">Loading…</p>
      </div>
    </div>
  )
}
