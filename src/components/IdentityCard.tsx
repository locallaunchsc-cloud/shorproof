import { lazy, Suspense, useState } from 'react'
import { Fingerprint } from '@/components/Fingerprint.tsx'
import { Button } from '@/components/ui/button.tsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.tsx'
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
import { Textarea } from '@/components/ui/textarea.tsx'
import { IDENTITY_WARNING, exportIdentityJson, importIdentityJson } from '@/crypto/identityFile.ts'
import { publicBundleText, visualFingerprint } from '@/crypto/fingerprint.ts'
import { ProtocolError, generateIdentity, publicLink, type SecretIdentity } from '@/crypto/protocol.ts'
import { copyText, downloadText } from '@/lib/clipboard.ts'

const BackupPanel = lazy(() => import('@/components/BackupPanel.tsx').then((mod) => ({ default: mod.BackupPanel })))

export function IdentityCard({
  identity,
  storageError,
  onSave,
  onClear,
  compact = false,
}: {
  identity: SecretIdentity | null
  storageError: string | null
  onSave: (identity: SecretIdentity) => void
  onClear: () => void
  compact?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [replaceOpen, setReplaceOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [backup, setBackup] = useState<'split' | 'restore' | null>(null)
  if (!identity && backup === 'split') setBackup(null)

  const origin = window.location.origin
  const link = identity ? publicLink(identity.public, origin) : ''
  const code = identity ? visualFingerprint(identity.public).code : ''
  const blob = identity ? publicBundleText(identity.public) : ''
  const file = identity ? exportIdentityJson(identity) : ''

  async function create() {
    setReplaceOpen(false)
    setBusy(true)
    setError(null)
    await paint()
    try {
      onSave(generateIdentity())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not generate keys.')
    } finally {
      setBusy(false)
    }
  }

  async function copy(label: string, value: string) {
    const ok = await copyText(value)
    setCopied(ok ? label : null)
    setError(ok ? null : 'Copy failed. Select the text and copy it manually.')
    if (ok) window.setTimeout(() => setCopied((current) => (current === label ? null : current)), 1600)
  }

  function acceptImport(raw: string) {
    try {
      onSave(importIdentityJson(raw))
      setImportOpen(false)
      setImportText('')
      setError(null)
    } catch (caught) {
      setError(caught instanceof ProtocolError ? caught.message : 'Could not import that identity.')
    }
  }

  return (
    <>
    <section className="no-print">
      {storageError ? (
        <p role="alert" className="text-sm text-destructive">
          {storageError}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {identity && compact ? (
        <div className="flex items-center justify-between gap-3">
          <p className="truncate font-mono text-xs text-muted-foreground">{code}</p>
          <div className="flex shrink-0 gap-1">
            <Button type="button" className="h-9 px-3" onClick={() => void copy('link', link)}>
              {copied === 'link' ? 'Link copied' : 'Copy link'}
            </Button>
            <Button type="button" variant="ghost" className="h-9" onClick={() => setBackup('split')}>
              Split backup
            </Button>
          </div>
        </div>
      ) : identity ? (
        <div className="flex flex-col gap-5">
          <Fingerprint identity={identity.public} size="sm" />
          <p className="text-sm text-muted-foreground">Compare this grid before you trust a link.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="h-10 px-4" onClick={() => void copy('link', link)}>
              {copied === 'link' ? 'Link copied' : 'Copy public link'}
            </Button>
            <Button type="button" variant="outline" className="h-10" onClick={() => setBackup('split')}>
              Split backup
            </Button>
            <Button type="button" variant="ghost" className="h-10" onClick={() => setExportOpen(true)}>
              Export
            </Button>
            <Button type="button" variant="ghost" className="h-10" onClick={() => setImportOpen(true)}>
              Import
            </Button>
            <Button type="button" variant="ghost" className="h-10" onClick={() => setBackup('restore')}>
              Restore
            </Button>
            <Button type="button" variant="ghost" className="h-10" onClick={() => void copy('blob', blob)}>
              {copied === 'blob' ? 'Blob copied' : 'Key blob'}
            </Button>
            <Button type="button" variant="ghost" className="h-10" onClick={() => setReplaceOpen(true)}>
              New
            </Button>
            <Button type="button" variant="ghost" className="h-10 text-destructive" onClick={() => setDeleteOpen(true)}>
              Delete
            </Button>
          </div>
          <p className="truncate font-mono text-xs text-muted-foreground" title={link}>
            {link}
          </p>
        </div>
      ) : (
        <div className="pt-8">
          <p className="text-[11px] tracking-[0.22em] text-primary">KEYS</p>
          <h2 className="mt-3 text-4xl font-medium tracking-tight">Your identity.</h2>
          <p className="mt-3 text-sm text-muted-foreground">Keys stay on this device.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button type="button" className="h-12 px-6 text-base" disabled={busy} onClick={() => void create()}>
              {busy ? 'Generating…' : 'Create identity'}
            </Button>
            <Button type="button" variant="outline" className="h-12 px-5" onClick={() => setImportOpen(true)}>
              Import
            </Button>
            <Button type="button" variant="outline" className="h-12 px-5" onClick={() => setBackup('restore')}>
              Restore from shares
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={replaceOpen} onOpenChange={setReplaceOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace the identity on this device?</AlertDialogTitle>
            <AlertDialogDescription>The keys on this device will be replaced.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep current keys</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={() => void create()}>
              Generate new keys
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete the keys on this device?</AlertDialogTitle>
            <AlertDialogDescription>Notes sealed to this identity will not open here.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onClear}>
              Delete keys
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Export identity</DialogTitle>
            <DialogDescription>{IDENTITY_WARNING}</DialogDescription>
          </DialogHeader>
          <Textarea readOnly value={file} className="field-sizing-fixed max-h-64 min-h-40 font-mono text-xs" />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" onClick={() => downloadText('shorproof-identity.json', file)}>
              Download file
            </Button>
            <Button type="button" variant="outline" onClick={() => void copy('file', file)}>
              {copied === 'file' ? 'Copied' : 'Copy JSON'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Import identity</DialogTitle>
            <DialogDescription>Paste an export, or choose the file. This replaces the keys on this device.</DialogDescription>
          </DialogHeader>
          <Textarea
            value={importText}
            onChange={(event) => setImportText(event.target.value)}
            placeholder='{"shorproof":"identity", ...}'
            className="field-sizing-fixed min-h-36 font-mono text-xs"
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" disabled={importText.trim().length === 0} onClick={() => acceptImport(importText)}>
              Import pasted JSON
            </Button>
            <Button variant="outline" asChild>
              <label>
                Choose file
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(event) => {
                    const chosen = event.target.files?.[0]
                    if (!chosen) return
                    void chosen.text().then((text) => acceptImport(text))
                    event.target.value = ''
                  }}
                />
              </label>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
    {backup ? (
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading backup…</p>}>
        <BackupPanel mode={backup} identity={identity} onSave={onSave} onClose={() => setBackup(null)} />
      </Suspense>
    ) : null}
    </>
  )
}

function paint(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 40)
  })
}
