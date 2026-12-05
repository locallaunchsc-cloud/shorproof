import { Link } from 'react-router'
import { Button } from '@/components/ui/button.tsx'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-background/60 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3">
        <Link to="/" className="flex items-center gap-2.5 text-foreground">
          <Mark />
          <span className="text-lg font-medium tracking-tight">ShorProof</span>
        </Link>
        <nav className="flex items-center gap-1" aria-label="Primary">
          <Button variant="ghost" className="hidden rounded-full sm:inline-flex" asChild>
            <Link to="/#how">How it works</Link>
          </Button>
          <Button variant="ghost" className="rounded-full" asChild>
            <Link to="/crack">Crack this</Link>
          </Button>
          <Button className="h-9 rounded-full px-4" asChild>
            <Link to="/app">Open app</Link>
          </Button>
        </nav>
      </div>
    </header>
  )
}

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="currentColor" opacity="0.06" />
      <g fill="#e4f56a">
        <rect x="5" y="5" width="4.5" height="4.5" rx="1.2" />
        <rect x="11.5" y="5" width="4.5" height="4.5" rx="1.2" opacity="0.45" />
        <rect x="18" y="5" width="4.5" height="4.5" rx="1.2" />
        <rect x="24.5" y="5" width="2.5" height="4.5" rx="1.2" opacity="0.7" />
        <rect x="5" y="11.5" width="4.5" height="4.5" rx="1.2" opacity="0.55" />
        <rect x="11.5" y="11.5" width="4.5" height="4.5" rx="1.2" />
        <rect x="18" y="11.5" width="4.5" height="4.5" rx="1.2" opacity="0.35" />
        <rect x="24.5" y="11.5" width="2.5" height="4.5" rx="1.2" />
        <rect x="5" y="18" width="4.5" height="4.5" rx="1.2" />
        <rect x="11.5" y="18" width="4.5" height="4.5" rx="1.2" opacity="0.4" />
        <rect x="18" y="18" width="4.5" height="4.5" rx="1.2" />
        <rect x="24.5" y="18" width="2.5" height="4.5" rx="1.2" opacity="0.65" />
        <rect x="5" y="24.5" width="4.5" height="2.5" rx="1.2" opacity="0.5" />
        <rect x="11.5" y="24.5" width="4.5" height="2.5" rx="1.2" />
        <rect x="18" y="24.5" width="4.5" height="2.5" rx="1.2" opacity="0.45" />
        <rect x="24.5" y="24.5" width="2.5" height="2.5" rx="1.2" />
      </g>
    </svg>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>Keys stay on this device.</p>
        <p>MIT. Unaudited.</p>
      </div>
    </footer>
  )
}
