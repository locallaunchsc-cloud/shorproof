import { useEffect, useState } from 'react'
import { Fingerprint } from '@/components/Fingerprint.tsx'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Label } from '@/components/ui/label.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'
import {
  describeShare,
  formatShareBlock,
  restoreIdentity,
  splitIdentity,
  type BackupShare,
  type ShareId,
} from '@/crypto/shares.ts'
import { ProtocolError, type SecretIdentity } from '@/crypto/protocol.ts'
import { copyText } from '@/lib/clipboard.ts'

const SPLIT_COPY =
  'This encrypts your identity with a random AES-256-GCM key and splits that key into 3 shares. Any single share reveals nothing about the key. That is information-theoretic: until a second share is present, the key is independent of the one you hold. You need any 2 of these 3. The encrypted identity is stored on each share, so the QR code is dense. Copying the text is the reliable way to keep a share. This splits the backup key. It does not change the limits of the rest of ShorProof.'

export function BackupPanel({
  mode,
  identity,
  onSave,
  onClose,
}: {
  mode: 'split' | 'restore'
  identity: SecretIdentity | null
  onSave: (identity: SecretIdentity) => void
  onClose: () => void
}) {
  useEffect(() => {
    document.getElementById(mode === 'split' ? 'split-backup' : 'restore-shares')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }, [mode])

  if (mode === 'split' && identity) {
    return <SplitBackup identity={identity} onClose={onClose} />
  }
  if (mode === 'restore') {
    return <RestoreBackup hasIdentity={identity !== null} onSave={onSave} onClose={onClose} />
  }
  return null
}

function SplitBackup({ identity, onClose }: { identity: SecretIdentity; onClose: () => void }) {
  const [result, setResult] = useState<{ identity: SecretIdentity; shares: BackupShare[] } | null>(null)
  const [failure, setFailure] = useState<{ identity: SecretIdentity; message: string } | null>(null)
  const [copied, setCopied] = useState<ShareId | null>(null)
  const shares = result?.identity === identity ? result.shares : null
  const error = failure?.identity === identity ? failure.message : null

  useEffect(() => {
    let cancel = false
    void splitIdentity(identity)
      .then((next) => {
        if (!cancel) setResult({ identity, shares: next })
      })
      .catch((caught: unknown) => {
        if (!cancel) {
          setFailure({
            identity,
            message: caught instanceof Error ? caught.message : 'Could not split this identity.',
          })
        }
      })
    return () => {
      cancel = true
    }
  }, [identity])

  async function copyShare(share: BackupShare) {
    const ok = await copyText(formatShareBlock(share))
    setCopied(ok ? share.id : null)
    if (!ok) setFailure({ identity, message: 'Copy failed. Select the share text and copy it manually.' })
    if (ok) window.setTimeout(() => setCopied((current) => (current === share.id ? null : current)), 1600)
  }

  const paper = shares?.find((share) => share.id === 3) ?? null
  const others = shares?.filter((share) => share.id !== 3) ?? []

  return (
    <section id="split-backup" className="scroll-mt-20 rounded-2xl bg-card p-5 ring-1 ring-foreground/10" aria-labelledby="split-backup-title">
      <div className="no-print flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-primary">2 OF 3</p>
          <h2 id="split-backup-title" className="mt-1 font-serif text-3xl tracking-tight">
            Split backup
          </h2>
        </div>
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
      <p className="no-print mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">{SPLIT_COPY}</p>
      {error ? (
        <p role="alert" className="no-print mt-4 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {!shares && !error ? <p className="no-print mt-4 text-sm text-muted-foreground">Splitting the backup key…</p> : null}
      {others.length > 0 ? (
        <div className="no-print mt-5 grid gap-4 lg:grid-cols-2">
          {others.map((share) => (
            <ShareCard key={share.id} share={share} copied={copied === share.id} onCopy={() => void copyShare(share)} />
          ))}
        </div>
      ) : null}
      {paper ? <PaperShare share={paper} copied={copied === paper.id} onCopy={() => void copyShare(paper)} /> : null}
    </section>
  )
}

function ShareCard({
  share,
  copied,
  onCopy,
}: {
  share: BackupShare
  copied: boolean
  onCopy: () => void
}) {
  return (
    <article className="rounded-2xl border border-white/10 p-4">
      <h3 className="font-serif text-2xl tracking-tight">{share.label}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{share.hint}</p>
      <ShareBody share={share} copied={copied} onCopy={onCopy} qrClass="h-auto w-full max-w-72 bg-white p-2" />
    </article>
  )
}

function PaperShare({
  share,
  copied,
  onCopy,
}: {
  share: BackupShare
  copied: boolean
  onCopy: () => void
}) {
  return (
    <article id="paper-share" className="mt-4 rounded-2xl bg-white p-5 text-neutral-900">
      <p className="font-mono text-[11px] tracking-[0.18em] text-neutral-600">PRINTABLE VIEW</p>
      <h3 className="mt-1 font-serif text-3xl tracking-tight">{share.label}</h3>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-700">
        Any one share reveals nothing about the AES key. Restore this identity with this paper share and either of the
        other two. The ciphertext printed here stays unreadable without that second share.
      </p>
      <ShareBody share={share} copied={copied} onCopy={onCopy} qrClass="h-auto w-full max-w-md bg-white p-2" light />
      <div className="no-print mt-4">
        <Button type="button" variant="outline" className="border-neutral-300 bg-white text-neutral-900" onClick={printPaper}>
          Print paper share
        </Button>
      </div>
    </article>
  )
}

function ShareBody({
  share,
  copied,
  onCopy,
  qrClass,
  light = false,
}: {
  share: BackupShare
  copied: boolean
  onCopy: () => void
  qrClass: string
  light?: boolean
}) {
  const muted = light ? 'text-neutral-600' : 'text-muted-foreground'
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
      <ShareQr key={share.text} text={share.text} label={share.label} className={qrClass} />
      <div className="min-w-0">
        <p className={`text-xs ${muted}`}>Fingerprint</p>
        <p className="font-mono text-sm">{share.fingerprintCode}</p>
        <p className={`mt-3 text-xs ${muted}`}>Checksum</p>
        <p className="font-mono text-sm">{share.checksum}</p>
        <Label htmlFor={`share-text-${share.id}`} className={`mt-3 ${muted}`}>
          Share text
        </Label>
        <Textarea
          id={`share-text-${share.id}`}
          readOnly
          value={formatShareBlock(share)}
          spellCheck={false}
          className="field-sizing-fixed mt-1.5 max-h-36 min-h-28 font-mono text-[11px] leading-relaxed"
        />
        <Button type="button" className="no-print mt-3" variant={light ? 'outline' : 'default'} onClick={onCopy}>
          {copied ? 'Copied' : 'Copy share'}
        </Button>
      </div>
    </div>
  )
}

function ShareQr({ text, label, className }: { text: string; label: string; className: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancel = false
    void import('qrcode')
      .then((mod) => mod.default.toDataURL(text, {
        errorCorrectionLevel: 'L',
        margin: 4,
        scale: 4,
        color: { dark: '#111111', light: '#ffffff' },
      }))
      .then((next) => {
        if (!cancel) setUrl(next)
      })
      .catch(() => {
        if (!cancel) setError('This share did not fit in one QR code. Copy the text instead.')
      })
    return () => {
      cancel = true
    }
  }, [text])

  if (error) return <p className="max-w-60 text-sm text-destructive">{error}</p>
  if (!url) {
    return (
      <div className="grid size-60 place-items-center bg-white text-sm text-neutral-600" aria-hidden="true">
        Drawing the QR code…
      </div>
    )
  }
  return <img src={url} alt={`QR code for ${label}`} className={className} />
}

function RestoreBackup({
  hasIdentity,
  onSave,
  onClose,
}: {
  hasIdentity: boolean
  onSave: (identity: SecretIdentity) => void
  onClose: () => void
}) {
  const [slots, setSlots] = useState<[string, string]>(['', ''])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [restored, setRestored] = useState<SecretIdentity | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  function setSlot(index: 0 | 1, value: string) {
    setSlots((current) => {
      const next: [string, string] = [current[0], current[1]]
      next[index] = value
      return next
    })
    setRestored(null)
    setLoaded(false)
    setError(null)
  }

  async function scan(index: 0 | 1, file: File | undefined) {
    if (!file) return
    setError(null)
    try {
      setSlot(index, await readQrImage(file))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not read that QR image.')
    }
  }

  async function rebuild() {
    setBusy(true)
    setError(null)
    setRestored(null)
    setLoaded(false)
    try {
      setRestored(await restoreIdentity(slots))
    } catch (caught) {
      setError(caught instanceof ProtocolError ? caught.message : 'Could not restore from those shares.')
    } finally {
      setBusy(false)
    }
  }

  function load() {
    if (!restored) return
    if (hasIdentity) {
      setConfirmOpen(true)
      return
    }
    onSave(restored)
    setLoaded(true)
  }

  return (
    <section id="restore-shares" className="no-print scroll-mt-20 rounded-2xl bg-card p-5 ring-1 ring-foreground/10" aria-labelledby="restore-shares-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-primary">2 OF 3</p>
          <h2 id="restore-shares-title" className="mt-1 font-serif text-3xl tracking-tight">
            Restore from shares
          </h2>
        </div>
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Paste any two shares, or scan a QR image of a share. ShorProof rebuilds the AES key from those two shares,
        decrypts the identity, and checks that the fingerprint matches the one written on the shares. One share cannot
        do that. Any single share reveals nothing about the key.
      </p>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {([0, 1] as const).map((index) => {
          const preview = previewShare(slots[index])
          return (
            <div key={index} className="flex flex-col gap-2">
              <Label htmlFor={`restore-share-${index + 1}`}>Share {index + 1}</Label>
              <Textarea
                id={`restore-share-${index + 1}`}
                value={slots[index]}
                onChange={(event) => setSlot(index, event.target.value)}
                placeholder="Paste a ShorProof backup share"
                spellCheck={false}
                className="field-sizing-fixed min-h-36 font-mono text-[11px]"
              />
              {preview ? <p className="font-mono text-xs text-muted-foreground">{preview}</p> : null}
              <Button variant="outline" asChild className="w-fit">
                <label>
                  Scan QR image
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => {
                      const chosen = event.target.files?.[0]
                      void scan(index, chosen)
                      event.target.value = ''
                    }}
                  />
                </label>
              </Button>
            </div>
          )
        })}
      </div>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="button" className="mt-4 h-11" disabled={busy || slots[0].trim() === '' || slots[1].trim() === ''} onClick={() => void rebuild()}>
        {busy ? 'Rebuilding…' : 'Rebuild and check fingerprint'}
      </Button>
      {restored ? (
        <div className="mt-5 rounded-2xl border border-emerald-300/30 bg-emerald-300/10 p-4" aria-live="polite">
          <p className="font-mono text-[11px] tracking-[0.18em] text-emerald-200">FINGERPRINT MATCHES</p>
          <p className="mt-2 text-sm">
            Both shares name this fingerprint, and the decrypted identity matches it. Load it only if this is the grid
            you expected.
          </p>
          <div className="mt-3">
            <Fingerprint identity={restored.public} size="sm" />
          </div>
          <Button type="button" className="mt-4" onClick={load}>
            {loaded ? 'Loaded on this device' : hasIdentity ? 'Replace keys on this device' : 'Load this identity'}
          </Button>
        </div>
      ) : null}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace the identity on this device?</AlertDialogTitle>
            <AlertDialogDescription>
              The keys in this browser will be overwritten with the identity rebuilt from these two shares.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep current keys</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!restored) return
                onSave(restored)
                setLoaded(true)
              }}
            >
              Load restored keys
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

function previewShare(text: string): string | null {
  if (!text.toUpperCase().includes('SPB1.')) return null
  try {
    const info = describeShare(text)
    return `${info.label} · ${info.fingerprintCode} · checksum ${info.checksum}`
  } catch {
    return null
  }
}

async function readQrImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('Could not read that image. Paste the share text instead.')
    context.drawImage(bitmap, 0, 0)
    const image = context.getImageData(0, 0, canvas.width, canvas.height)
    const jsQR = (await import('jsqr')).default
    const code = jsQR(new Uint8ClampedArray(image.data), image.width, image.height)
    if (!code?.data?.includes('SPB1.')) {
      throw new Error('No ShorProof share QR found in that image. Paste the share text instead.')
    }
    return code.data
  } finally {
    bitmap.close()
  }
}

function printPaper(): void {
  document.body.classList.add('printing-share')
  const done = () => {
    document.body.classList.remove('printing-share')
    window.removeEventListener('afterprint', done)
  }
  window.addEventListener('afterprint', done)
  window.print()
}
