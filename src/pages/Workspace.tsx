import { useEffect, useMemo, useState } from 'react'
import { Fingerprint, FingerprintFace } from '@/components/Fingerprint.tsx'
import { MessageText } from '@/components/MessageText.tsx'
import { IdentityCard } from '@/components/IdentityCard.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Label } from '@/components/ui/label.tsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'
import { visualFingerprint, visualFromDigest } from '@/crypto/fingerprint.ts'
import {
  KEM_CIPHERTEXT_BYTES,
  OFFSETS,
  ProtocolError,
  SIGNATURE_BYTES,
  inspect,
  messageLink,
  open,
  parseMessageInput,
  parsePublicInput,
  seal,
  type EnvelopeInspection,
  type OpenedMessage,
  type PublicIdentity,
  type SecretIdentity,
} from '@/crypto/protocol.ts'
import { useIdentity } from '@/hooks/useIdentity.ts'
import { copyText, tweetIntent } from '@/lib/clipboard.ts'
import { loadIdentity } from '@/storage/identityStore.ts'

function hashLink(prefix: '#m.' | '#id.'): string {
  if (typeof window === 'undefined') return ''
  if (!window.location.hash.startsWith(prefix)) return ''
  return `${window.location.origin}/${window.location.hash}`
}

type ReadState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | {
      status: 'sealed'
      inspection: EnvelopeInspection
      opened?: OpenedMessage
      openError?: string
    }

export function Workspace() {
  const { identity, error: storageError, save, remove } = useIdentity()
  const [tab, setTab] = useState(() => (hashLink('#m.') ? 'read' : 'send'))
  const [recipientInput, setRecipientInput] = useState(() => hashLink('#id.'))
  const [message, setMessage] = useState('')
  const [sealError, setSealError] = useState<string | null>(null)
  const [sealedLink, setSealedLink] = useState<string | null>(null)
  const [sealedNote, setSealedNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [readInput, setReadInput] = useState(() => hashLink('#m.'))
  const [readState, setReadState] = useState<ReadState>(() => {
    const link = hashLink('#m.')
    return link ? readSealed(link, loadIdentity().identity) : { status: 'idle' }
  })

  useEffect(() => {
    document.title = 'Send a sealed note · ShorProof'
  }, [])

  useEffect(() => {
    function onHash() {
      const messageLinkOnPage = hashLink('#m.')
      const identityLink = hashLink('#id.')
      if (messageLinkOnPage) {
        setTab('read')
        setReadInput(messageLinkOnPage)
        setReadState(readSealed(messageLinkOnPage, identity))
      } else if (identityLink) {
        setTab('send')
        setRecipientInput(identityLink)
      }
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [identity])

  const recipient = useMemo(() => parseRecipient(recipientInput), [recipientInput])

  async function sealNote() {
    if (!identity) {
      setSealError('Create or import an identity before sealing. The signature has to come from a key you hold.')
      return
    }
    if (!recipient.identity) {
      setSealError(recipient.error ?? 'Paste their public link.')
      return
    }
    setBusy(true)
    setSealError(null)
    setSealedLink(null)
    await paint()
    try {
      const envelope = seal(message, identity, recipient.identity)
      const link = messageLink(envelope, window.location.origin)
      setSealedLink(link)
      setSealedNote(null)
    } catch (caught) {
      setSealError(caught instanceof ProtocolError ? caught.message : 'Could not seal that message.')
    } finally {
      setBusy(false)
    }
  }

  async function copyLink() {
    if (!sealedLink) return
    const ok = await copyText(sealedLink)
    setCopied(ok)
    setSealedNote(ok ? null : 'Copy failed. Select the link and copy it manually.')
    if (ok) window.setTimeout(() => setCopied(false), 1600)
  }

  function share() {
    if (!sealedLink) return
    const intent = tweetIntent(sealedLink)
    if (!intent.linkFits) {
      void copyText(sealedLink).then((ok) => {
        setSealedNote(
          ok
            ? 'Link copied. X will not fit a post-quantum signature, so paste the link into the post.'
            : 'Copy the link from the box, then paste it into the post.',
        )
      })
    } else {
      setSealedNote(null)
    }
    window.open(intent.href, '_blank', 'noopener,noreferrer')
  }

  function openPasted(current: SecretIdentity | null = identity) {
    setReadState(readSealed(readInput, current))
  }

  function storeIdentity(next: SecretIdentity) {
    save(next)
    if (readInput.trim()) setReadState(readSealed(readInput, next))
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <IdentityCard identity={identity} storageError={storageError} onSave={storeIdentity} onClear={remove} />

      <Tabs value={tab} onValueChange={setTab} className="no-print">
        <TabsList className="h-12!">
          <TabsTrigger value="send" className="px-5">
            Seal
          </TabsTrigger>
          <TabsTrigger value="read" className="px-5">
            Open
          </TabsTrigger>
        </TabsList>

        <TabsContent value="send" className="mt-4">
          <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="font-serif text-3xl tracking-tight">Seal a note</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Paste their public link. ShorProof encapsulates to their ML-KEM-768 and X25519 keys, encrypts with
              AES-256-GCM, and signs with your SLH-DSA key. Both shared secrets go into HKDF.
            </p>
            <div className="mt-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="recipient">Their public link or key blob</Label>
                <Textarea
                  id="recipient"
                  value={recipientInput}
                  onChange={(event) => setRecipientInput(event.target.value)}
                  placeholder="https://…/#id."
                  className="field-sizing-fixed min-h-24 font-mono text-xs"
                  spellCheck={false}
                />
              </div>
              {recipient.identity ? (
                <div className="rounded-xl border border-white/10 p-4">
                  <p className="text-sm text-muted-foreground">Sealing for this fingerprint. Compare the grid first.</p>
                  <div className="mt-3">
                    <Fingerprint identity={recipient.identity} size="sm" />
                  </div>
                </div>
              ) : recipient.error ? (
                <p role="alert" className="text-sm text-destructive">
                  {recipient.error}
                </p>
              ) : null}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Meet at the old radio tower."
                  className="field-sizing-fixed min-h-36 text-base"
                  maxLength={8000}
                />
              </div>
              {sealError ? (
                <p role="alert" className="text-sm text-destructive">
                  {sealError}
                </p>
              ) : null}
              <Button type="button" className="h-11 w-full sm:w-fit" disabled={busy} onClick={() => void sealNote()}>
                {busy ? 'Sealing and signing…' : 'Seal message'}
              </Button>
            </div>

            {sealedLink ? (
              <div className="mt-6 rounded-2xl border border-primary/30 bg-primary/5 p-4">
                <p className="font-mono text-[11px] tracking-[0.18em] text-primary">SEALED LINK</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {sealedLink.length.toLocaleString('en-US')} characters. Signature {SIGNATURE_BYTES.toLocaleString('en-US')}{' '}
                  bytes, ML-KEM ciphertext {KEM_CIPHERTEXT_BYTES.toLocaleString('en-US')} bytes, encrypted body starts
                  at byte {OFFSETS.ciphertext.toLocaleString('en-US')}. The link is the ciphertext. It does not touch a
                  server.
                </p>
                <Textarea readOnly value={sealedLink} className="mt-3 field-sizing-fixed min-h-28 font-mono text-xs" />
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Button type="button" onClick={() => void copyLink()}>
                    {copied ? 'Copied' : 'Copy link'}
                  </Button>
                  <Button type="button" variant="outline" onClick={share}>
                    Share to X
                  </Button>
                </div>
                {sealedNote ? <p className="mt-3 text-sm text-muted-foreground">{sealedNote}</p> : null}
                <p className="mt-3 text-xs text-muted-foreground">
                  X cannot hold a link this long. Share opens a post with the intro, and the link is copied so you can
                  paste it.
                </p>
              </div>
            ) : null}
          </section>
        </TabsContent>

        <TabsContent value="read" className="mt-4">
          <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="font-serif text-3xl tracking-tight">Open a note</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Paste a sealed link. The signature can be checked by anyone. Only the matching identity can read the
              text.
            </p>
            <div className="mt-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sealed">Sealed link</Label>
                <Textarea
                  id="sealed"
                  value={readInput}
                  onChange={(event) => setReadInput(event.target.value)}
                  placeholder="https://…/#m."
                  className="field-sizing-fixed min-h-24 font-mono text-xs"
                  spellCheck={false}
                />
              </div>
              <Button type="button" className="h-11 w-full sm:w-fit" onClick={() => openPasted()}>
                Open message
              </Button>
              <ReadResult state={readState} />
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ReadResult({ state }: { state: ReadState }) {
  if (state.status === 'idle') return null
  if (state.status === 'error') {
    return (
      <p role="alert" className="text-sm text-destructive">
        {state.message}
      </p>
    )
  }
  const senderFace = visualFingerprint(state.inspection.sender)
  const recipientFace = visualFromDigest(state.inspection.recipientFingerprint)
  const verified = state.inspection.signatureValid
  return (
    <div className="flex flex-col gap-4">
      <div
        role={verified ? undefined : 'alert'}
        className={
          verified
            ? 'rounded-2xl border border-emerald-300/30 bg-emerald-300/10 p-4'
            : 'rounded-2xl border border-destructive/40 bg-destructive/10 p-4'
        }
      >
        <p className={`font-mono text-[11px] tracking-[0.18em] ${verified ? 'text-emerald-200' : 'text-red-200'}`}>
          {verified ? 'SIGNATURE VERIFIED' : 'SIGNATURE FAILED'}
        </p>
        <p className="mt-2 text-sm">
          {verified
            ? 'Sent by this fingerprint. Compare it with the person you expected.'
            : 'Do not trust this message. The signature does not match the sender key inside the link.'}
        </p>
        <div className="mt-3">
          <FingerprintFace face={senderFace} size="sm" />
        </div>
      </div>
      <div className="rounded-xl border border-white/10 p-4">
        <p className="text-xs text-muted-foreground">Sealed for</p>
        <p className="mt-1 font-mono text-sm">{recipientFace.code}</p>
      </div>
      {state.opened ? (
        <article className="rounded-2xl bg-background/60 p-5 ring-1 ring-foreground/10">
          {!state.opened.signatureValid ? (
            <p className="mb-3 text-sm text-destructive">
              The text below decrypted, and the signature still failed. Treat the words as unauthenticated.
            </p>
          ) : null}
          <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">PLAINTEXT</p>
          <MessageText text={state.opened.plaintext} />
        </article>
      ) : null}
      {state.openError ? (
        <p role="alert" className="text-sm text-destructive">
          {state.openError}
        </p>
      ) : null}
    </div>
  )
}

function parseRecipient(input: string): { identity: PublicIdentity | null; error: string | null } {
  if (!input.trim()) return { identity: null, error: null }
  try {
    return { identity: parsePublicInput(input), error: null }
  } catch (caught) {
    return {
      identity: null,
      error: caught instanceof ProtocolError ? caught.message : 'Could not read that public identity.',
    }
  }
}

function readSealed(input: string, identity: SecretIdentity | null): ReadState {
  if (!input.trim()) return { status: 'error', message: 'Paste a sealed message link.' }
  try {
    const envelope = parseMessageInput(input)
    const inspection = inspect(envelope)
    if (!identity) {
      return {
        status: 'sealed',
        inspection,
        openError: 'Import the matching identity to read the note. The signature above was checked without it.',
      }
    }
    try {
      return { status: 'sealed', inspection, opened: open(envelope, identity) }
    } catch (caught) {
      return {
        status: 'sealed',
        inspection,
        openError: caught instanceof ProtocolError ? caught.message : 'Could not open this message.',
      }
    }
  } catch (caught) {
    return {
      status: 'error',
      message: caught instanceof ProtocolError ? caught.message : 'Could not read that link.',
    }
  }
}

function paint(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 40)
  })
}
