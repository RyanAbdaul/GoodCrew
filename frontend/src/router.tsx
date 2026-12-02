import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { RedirectIfAuthenticated, RequireAuth } from '@/auth/RequireAuth'
import { AppShell } from '@/components/layout/AppShell'

const LandingPage = lazy(() => import('@/features/landing/LandingPage'))
const AuthPage = lazy(() => import('@/features/auth/AuthPage'))
const AuthCallbackPage = lazy(() => import('@/features/auth/AuthCallbackPage'))
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'))
const ExplorePage = lazy(() => import('@/features/explore/ExplorePage'))
const ProjectsPage = lazy(() => import('@/features/projects/ProjectsPage'))
const CreateProjectPage = lazy(() => import('@/features/projects/CreateProjectPage'))
const ProjectDetailPage = lazy(() => import('@/features/project-detail/ProjectDetailPage'))
const CrewAiPage = lazy(() => import('@/features/project-detail/ai/CrewAiPage'))
const ApplicationsPage = lazy(() => import('@/features/applications/ApplicationsPage'))
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage'))
const NotFoundPage = lazy(() => import('@/features/NotFoundPage'))
const AppNotFoundPage = lazy(() => import('@/features/AppNotFoundPage'))

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route
        path="/auth"
        element={
          <RedirectIfAuthenticated>
            <AuthPage />
          </RedirectIfAuthenticated>
        }
      />

      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="explore" element={<ExplorePage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/new" element={<CreateProjectPage />} />
        <Route path="projects/:workspaceId" element={<ProjectDetailPage />} />
        <Route path="projects/:workspaceId/ai" element={<CrewAiPage />} />
        <Route path="applications" element={<ApplicationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<AppNotFoundPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
