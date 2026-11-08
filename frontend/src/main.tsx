import '@fontsource-variable/plus-jakarta-sans'
import './styles/globals.css'
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster, toast } from 'sonner'
import App from './App'
import { ApiError } from './api/client'
import { AuthProvider } from './auth/AuthProvider'
import { getErrorMessage } from './lib/errors'
import { touchStreak } from './lib/streak'

touchStreak()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false
        return failureCount < 2
      },
    },
    mutations: {
      retry: false,
    },
  },
  mutationCache: new MutationCache({
    onError: (error) => {
      const unexpected =
        error instanceof ApiError ? error.status === 0 || error.status >= 500 : true
      if (unexpected) toast.error(getErrorMessage(error))
    },
  }),
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
      <Toaster
        position="bottom-right"
        mobileOffset={{ bottom: 88, left: 16, right: 16 }}
        theme="light"
        closeButton
        toastOptions={{
          style: {
            borderRadius: '12px',
            border: '1px solid var(--color-line)',
            fontFamily: 'inherit',
            color: 'var(--color-ink)',
          },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
)
