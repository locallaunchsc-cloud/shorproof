import { Link } from 'react-router'
import { Button } from '@/components/ui/button.tsx'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2.5 text-foreground">
          <Mark />
          <span className="font-serif text-2xl leading-none tracking-tight">ShorProof</span>
        </Link>
        <nav className="flex items-center gap-1" aria-label="Primary">
          <Button variant="ghost" className="hidden sm:inline-flex" asChild>
            <Link to="/#how">How it works</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/crack">Crack this</Link>
          </Button>
          <Button className="h-9 px-3" asChild>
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
      <rect width="32" height="32" rx="7" fill="currentColor" opacity="0.08" />
      <g fill="#e4f56a">
        <rect x="5" y="5" width="4.5" height="4.5" rx="1" />
        <rect x="11.5" y="5" width="4.5" height="4.5" rx="1" opacity="0.45" />
        <rect x="18" y="5" width="4.5" height="4.5" rx="1" />
        <rect x="24.5" y="5" width="2.5" height="4.5" rx="1" opacity="0.7" />
        <rect x="5" y="11.5" width="4.5" height="4.5" rx="1" opacity="0.55" />
        <rect x="11.5" y="11.5" width="4.5" height="4.5" rx="1" />
        <rect x="18" y="11.5" width="4.5" height="4.5" rx="1" opacity="0.35" />
        <rect x="24.5" y="11.5" width="2.5" height="4.5" rx="1" />
        <rect x="5" y="18" width="4.5" height="4.5" rx="1" />
        <rect x="11.5" y="18" width="4.5" height="4.5" rx="1" opacity="0.4" />
        <rect x="18" y="18" width="4.5" height="4.5" rx="1" />
        <rect x="24.5" y="18" width="2.5" height="4.5" rx="1" opacity="0.65" />
        <rect x="5" y="24.5" width="4.5" height="2.5" rx="1" opacity="0.5" />
        <rect x="11.5" y="24.5" width="4.5" height="2.5" rx="1" />
        <rect x="18" y="24.5" width="4.5" height="2.5" rx="1" opacity="0.45" />
        <rect x="24.5" y="24.5" width="2.5" height="2.5" rx="1" />
      </g>
    </svg>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>ShorProof. Keys stay in this browser unless you export them or split a backup.</p>
        <p>MIT license. Unaudited hobby project.</p>
      </div>
    </footer>
  )
}
