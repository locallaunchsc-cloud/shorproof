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
import { publicBundleText } from '@/crypto/fingerprint.ts'
import { ProtocolError, generateIdentity, publicLink, type SecretIdentity } from '@/crypto/protocol.ts'
import { copyText, downloadText } from '@/lib/clipboard.ts'

const BackupPanel = lazy(() => import('@/components/BackupPanel.tsx').then((mod) => ({ default: mod.BackupPanel })))

export function IdentityCard({
  identity,
  storageError,
  onSave,
  onClear,
}: {
  identity: SecretIdentity | null
  storageError: string | null
  onSave: (identity: SecretIdentity) => void
  onClear: () => void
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
    <section className="no-print rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-primary">YOUR IDENTITY</p>
          <h2 className="mt-1 font-serif text-3xl tracking-tight">
            {identity ? 'Keys on this device' : 'No keys yet'}
          </h2>
        </div>
        {identity ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setExportOpen(true)}>
              Export
            </Button>
            <Button type="button" variant="outline" onClick={() => setImportOpen(true)}>
              Import
            </Button>
            <Button type="button" variant="outline" onClick={() => setBackup('split')}>
              Split backup
            </Button>
            <Button type="button" variant="outline" onClick={() => setBackup('restore')}>
              Restore
            </Button>
            <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>
              Delete
            </Button>
          </div>
        ) : null}
      </div>

      {storageError ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {storageError}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {identity ? (
        <div className="mt-5 grid gap-6 lg:grid-cols-[auto_1fr] lg:items-start">
          <Fingerprint identity={identity.public} />
          <div className="flex min-w-0 flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              Share the link. Ask the other person to compare this grid with you on a channel you already trust.
              The short code is a check, not a key.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" className="h-11" onClick={() => void copy('link', link)}>
                {copied === 'link' ? 'Link copied' : 'Copy public link'}
              </Button>
              <Button type="button" variant="outline" className="h-11" onClick={() => void copy('blob', blob)}>
                {copied === 'blob' ? 'Blob copied' : 'Copy public key blob'}
              </Button>
              <Button type="button" variant="secondary" className="h-11" onClick={() => setReplaceOpen(true)}>
                New identity
              </Button>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs text-muted-foreground">Public link</span>
              <Textarea readOnly value={link} className="field-sizing-fixed min-h-24 font-mono text-xs" />
            </label>
            <p className="text-xs leading-relaxed text-muted-foreground">{IDENTITY_WARNING}</p>
          </div>
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-4">
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
            One click generates an ML-KEM-768 keypair, an X25519 keypair, and an SLH-DSA keypair. They are saved in
            localStorage on this device. Nothing is uploaded.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" className="h-11 px-5" disabled={busy} onClick={() => void create()}>
              {busy ? 'Generating keys…' : 'Create identity'}
            </Button>
            <Button type="button" variant="outline" className="h-11" onClick={() => setImportOpen(true)}>
              Import an identity file
            </Button>
            <Button type="button" variant="outline" className="h-11" onClick={() => setBackup('restore')}>
              Restore from shares
            </Button>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{IDENTITY_WARNING}</p>
        </div>
      )}

      <AlertDialog open={replaceOpen} onOpenChange={setReplaceOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace the identity on this device?</AlertDialogTitle>
            <AlertDialogDescription>
              The keys in this browser will be overwritten. Export them first if you still want to read messages
              sealed to this fingerprint.
            </AlertDialogDescription>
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
            <AlertDialogDescription>
              Messages sealed to this identity become unreadable here. An exported file can restore them.
            </AlertDialogDescription>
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
            <DialogDescription>
              Paste the JSON from an export, or choose the file. This replaces the keys currently stored in this
              browser.
            </DialogDescription>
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
