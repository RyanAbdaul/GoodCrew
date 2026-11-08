import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

export default function AppNotFoundPage() {
  useDocumentTitle('Page not found')

  return (
    <div className="flex min-h-[55vh] items-center justify-center">
      <EmptyState
        icon={Compass}
        title="This page does not exist"
        description="The link may be outdated, or the project may have moved. Your dashboard is still right where you left it."
        action={
          <Link to="/app/dashboard">
            <Button>Back to dashboard</Button>
          </Link>
        }
        className="w-full max-w-lg"
      />
    </div>
  )
}
