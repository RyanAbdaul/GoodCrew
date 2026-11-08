import { MotionConfig } from 'motion/react'
import { Suspense, useEffect } from 'react'
import { usePrefs } from '@/stores/prefs'
import { useReducedMotionPreference } from '@/lib/useReducedMotionPreference'
import { BootSplash } from '@/components/ui/Spinner'
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary'
import { AppRoutes } from '@/router'

export default function App() {
  const motionPreference = usePrefs((state) => state.motion)
  const reducedMotion = useReducedMotionPreference()

  const motionConfig =
    reducedMotion || motionPreference === 'reduced'
      ? 'always'
      : motionPreference === 'full'
        ? 'never'
        : 'user'

  useEffect(() => {
    document.documentElement.classList.toggle('cc-reduce-motion', reducedMotion)
  }, [reducedMotion])

  return (
    <MotionConfig reducedMotion={motionConfig}>
      <ErrorBoundary>
        <Suspense fallback={<BootSplash />}>
          <AppRoutes />
        </Suspense>
      </ErrorBoundary>
    </MotionConfig>
  )
}
