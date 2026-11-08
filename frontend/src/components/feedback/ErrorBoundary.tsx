import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Logo } from '@/components/ui/Logo'

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error', error, info.componentStack)
  }

  override render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-canvas px-6 text-center">
        <div className="cc-grid-fade pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative flex flex-col items-center">
          <Logo size={32} />
          <span className="mt-8 flex size-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-[20px] font-extrabold tracking-[-0.02em] text-ink">
            Something broke on this screen.
          </h1>
          <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-muted">
            Your data is safe. Reload the page to get back to your crew, or head home if the problem
            keeps happening.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button onClick={() => window.location.reload()}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Reload page
            </Button>
            <Button variant="secondary" onClick={() => (window.location.href = '/')}>
              Back to safety
            </Button>
          </div>
        </div>
      </div>
    )
  }
}
