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
  ProtocolError,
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

  const sealStep = busy ? 1 : sealedLink ? 2 : 0
  const openStep = readState.status === 'sealed' ? 1 : 0
  const showFlow = Boolean(identity) || tab === 'read'

  return (
    <div className="mx-auto flex max-w-2xl flex-col px-5 pt-14 pb-28">
      <IdentityCard
        identity={identity}
        storageError={storageError}
        onSave={storeIdentity}
        onClear={remove}
        compact={tab === 'read' && readState.status === 'sealed'}
      />

      {showFlow ? (
        <Tabs value={tab} onValueChange={setTab} className="no-print mt-14">
          <TabsList className="mx-auto h-11! rounded-full bg-white/5 p-1">
            <TabsTrigger value="send" className="rounded-full px-5 data-active:bg-white/10">
              Seal
            </TabsTrigger>
            <TabsTrigger value="read" className="rounded-full px-5 data-active:bg-white/10">
              Open
            </TabsTrigger>
          </TabsList>

          <TabsContent value="send" className="step-in mt-10">
            <Steps steps={['Compose', 'Lock', 'Share']} current={sealStep} />
            {sealedLink ? (
              <div className="mt-8">
                <h2 className="text-4xl font-medium tracking-tight">Link ready.</h2>
                <p className="mt-2 text-sm text-muted-foreground">The ciphertext is the link. It never touches a server.</p>
                <Textarea readOnly value={sealedLink} className="mt-6 field-sizing-fixed min-h-28 rounded-2xl font-mono text-xs" />
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Button type="button" className="h-11 px-5" onClick={() => void copyLink()}>
                    {copied ? 'Copied' : 'Copy link'}
                  </Button>
                  <Button type="button" variant="outline" className="h-11 px-5" onClick={share}>
                    Share to X
                  </Button>
                </div>
                {sealedNote ? <p className="mt-3 text-sm text-muted-foreground">{sealedNote}</p> : null}
                <p className="mt-3 text-xs text-muted-foreground">
                  {sealedLink.length.toLocaleString('en-US')} characters. A post will not hold it, so Share copies the link.
                </p>
                <Button type="button" variant="ghost" className="mt-4 px-0" onClick={() => setSealedLink(null)}>
                  Edit note
                </Button>
              </div>
            ) : (
              <div className="mt-8">
                <h2 className="text-4xl font-medium tracking-tight">Seal a note.</h2>
                <p className="mt-2 text-sm text-muted-foreground">Paste their public link.</p>
                <div className="mt-8 flex flex-col gap-5">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="recipient">To</Label>
                    <Textarea
                      id="recipient"
                      value={recipientInput}
                      onChange={(event) => setRecipientInput(event.target.value)}
                      placeholder="https://…/#id."
                      className="field-sizing-fixed min-h-24 rounded-2xl font-mono text-xs"
                      spellCheck={false}
                    />
                  </div>
                  {recipient.identity ? (
                    <div>
                      <p className="text-sm text-muted-foreground">Compare this grid first.</p>
                      <div className="mt-3">
                        <Fingerprint identity={recipient.identity} size="sm" />
                      </div>
                    </div>
                  ) : recipient.error ? (
                    <p role="alert" className="text-sm text-destructive">
                      {recipient.error}
                    </p>
                  ) : null}
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="message">Note</Label>
                    <Textarea
                      id="message"
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      placeholder="Meet at the old radio tower."
                      className="field-sizing-fixed min-h-32 rounded-2xl text-base"
                      maxLength={8000}
                    />
                  </div>
                  {sealError ? (
                    <p role="alert" className="text-sm text-destructive">
                      {sealError}
                    </p>
                  ) : null}
                  <Button type="button" className="h-12 w-full text-base sm:w-fit" disabled={busy} onClick={() => void sealNote()}>
                    {busy ? 'Locking…' : 'Seal message'}
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="read" className="step-in mt-10">
            <Steps steps={['Open', 'Verified']} current={openStep} />
            <div className="mt-8">
              {readState.status === 'sealed' ? (
                <ReadResult state={readState} />
              ) : (
                <>
                  <h2 className="text-4xl font-medium tracking-tight">Open a note.</h2>
                  <p className="mt-2 text-sm text-muted-foreground">Anyone can check the signature.</p>
                </>
              )}
              <div className="mt-8 flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="sealed">Link</Label>
                  <Textarea
                    id="sealed"
                    value={readInput}
                    onChange={(event) => setReadInput(event.target.value)}
                    placeholder="https://…/#m."
                    className="field-sizing-fixed min-h-24 rounded-2xl font-mono text-xs"
                    spellCheck={false}
                  />
                </div>
                <Button type="button" className="h-12 w-full text-base sm:w-fit" onClick={() => openPasted()}>
                  Open message
                </Button>
                {readState.status !== 'sealed' ? <ReadResult state={readState} /> : null}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      ) : null}
    </div>
  )
}

function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tracking-wide text-muted-foreground">
      {steps.map((label, index) => (
        <li key={label} className="flex items-center gap-3">
          {index > 0 ? <span className="h-px w-5 bg-white/20" aria-hidden="true" /> : null}
          <span className={index === current ? 'text-foreground' : undefined}>
            <span className={index <= current ? 'text-primary' : undefined}>{index + 1}</span> {label}
          </span>
        </li>
      ))}
    </ol>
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
    <div className="flex flex-col gap-6">
      <div role={verified ? undefined : 'alert'}>
        <p className={`text-[11px] tracking-[0.22em] ${verified ? 'text-primary' : 'text-destructive'}`}>
          {verified ? 'VERIFIED' : 'NOT VERIFIED'}
        </p>
        {state.opened ? (
          <article className="mt-4">
            {!state.opened.signatureValid ? (
              <p className="mb-2 text-sm text-destructive">The text decrypted, and the signature still failed.</p>
            ) : null}
            <MessageText text={state.opened.plaintext} />
          </article>
        ) : null}
        <h2 className="mt-8 text-3xl font-medium tracking-tight">
          {verified ? 'Signed by this fingerprint.' : 'Do not trust this note.'}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">Sealed for {recipientFace.code}.</p>
        <div className="mt-5">
          <FingerprintFace face={senderFace} />
        </div>
      </div>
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
