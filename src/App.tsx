import { Component, Suspense, lazy, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { SiteFooter, SiteHeader } from '@/components/SiteHeader.tsx'
import { Landing } from '@/pages/Landing.tsx'

const Workspace = lazy(() => import('@/pages/Workspace.tsx').then((mod) => ({ default: mod.Workspace })))
const Bounty = lazy(() => import('@/pages/Bounty.tsx').then((mod) => ({ default: mod.Bounty })))

export default function App() {
  return (
    <BrowserRouter>
      <AppBoundary>
        <div className="flex min-h-svh flex-col">
          <SiteHeader />
          <HashGate />
          <main className="flex-1">
            <Suspense fallback={<p className="px-4 py-16 text-sm text-muted-foreground">Loading…</p>}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/app" element={<Workspace />} />
                <Route path="/crack" element={<Bounty />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </main>
          <SiteFooter />
        </div>
      </AppBoundary>
    </BrowserRouter>
  )
}

function HashGate() {
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => {
    const hash = location.hash
    if ((hash.startsWith('#id.') || hash.startsWith('#m.')) && location.pathname !== '/app') {
      navigate({ pathname: '/app', hash }, { replace: true })
    }
  }, [location.hash, location.pathname, navigate])
  return null
}

type BoundaryState = { error: Error | null }

class AppBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-lg px-4 py-16">
          <h1 className="text-4xl font-medium tracking-tight">This page hit an error.</h1>
          <p className="mt-3 text-sm text-muted-foreground">{this.state.error.message}</p>
        </div>
      )
    }
    return this.props.children
  }
}
