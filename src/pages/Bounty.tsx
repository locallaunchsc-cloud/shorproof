import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Fingerprint, FingerprintFace } from '@/components/Fingerprint.tsx'
import { Button } from '@/components/ui/button.tsx'
import { BOUNTY } from '@/challenge/constants.ts'
import { publicChallenge } from '@/challenge/challenge.ts'
import { visualFingerprint, visualFromDigest } from '@/crypto/fingerprint.ts'
import {
  ProtocolError,
  inspect,
  open,
  parseMessageInput,
  parsePublicInput,
  type EnvelopeInspection,
} from '@/crypto/protocol.ts'
import { useIdentity } from '@/hooks/useIdentity.ts'
import { copyText } from '@/lib/clipboard.ts'

export function Bounty() {
  const { identity } = useIdentity()
  const [inspection, setInspection] = useState<EnvelopeInspection | null>(null)
  const [inspectError, setInspectError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const recipient = useMemo(() => parsePublicInput(publicChallenge.recipient.publicBundle), [])
  const recipientFace = useMemo(() => visualFingerprint(recipient), [recipient])
  const link = `${window.location.origin}/#m.${publicChallenge.envelope}`

  useEffect(() => {
    document.title = 'Crack this · ShorProof'
  }, [])

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      try {
        const result = inspect(parseMessageInput(publicChallenge.envelope))
        if (!cancelled) setInspection(result)
      } catch (caught) {
        if (!cancelled) {
          setInspectError(caught instanceof Error ? caught.message : 'The challenge envelope could not be checked.')
        }
      }
    }, 30)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  function tryOpen() {
    if (!identity) {
      setAttempt('Create or import an identity on this device, then try again. Your own keys do not open this challenge.')
      return
    }
    try {
      const opened = open(parseMessageInput(publicChallenge.envelope), identity)
      setAttempt(
        opened.signatureValid
          ? `The seal opened. Plaintext: ${opened.plaintext}`
          : 'The bytes decrypted and the signature failed. That is not a solution.',
      )
    } catch (caught) {
      setAttempt(
        caught instanceof ProtocolError
          ? caught.message
          : 'Your identity cannot open this challenge.',
      )
    }
  }

  async function copyLink() {
    const ok = await copyText(link)
    setCopied(ok)
    if (ok) window.setTimeout(() => setCopied(false), 1600)
  }

  const senderFace = inspection ? visualFingerprint(inspection.sender) : null
  const sealedFor = inspection ? visualFromDigest(inspection.recipientFingerprint) : null

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12">
      <div className="max-w-3xl">
        <p className="font-mono text-[11px] tracking-[0.2em] text-primary">PUBLIC CHALLENGE</p>
        <h1 className="mt-3 font-serif text-5xl tracking-tight sm:text-7xl">Crack this.</h1>
        <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
          This message is sealed with the same post-quantum standards the US government just published. It is designed
          to resist quantum attacks. Decrypt it and claim the prize.
        </p>
      </div>

      <section className="rounded-3xl bg-primary px-6 py-8 text-primary-foreground sm:px-10">
        <p className="font-mono text-[11px] tracking-[0.18em] opacity-70">PRIZE</p>
        <p className="mt-2 font-serif text-5xl tracking-tight sm:text-6xl">{BOUNTY.prizeLabel}</p>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed opacity-80">{BOUNTY.claimInstructions}</p>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
          <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground">THE LOCK</p>
          <h2 className="mt-2 font-serif text-3xl tracking-tight">Sealed for</h2>
          <div className="mt-4">
            <Fingerprint identity={recipient} />
          </div>
          <p className="mt-4 break-all font-mono text-[11px] text-muted-foreground">{recipientFace.hex}</p>
        </article>
        <article className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
          <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground">THE SIGNATURE</p>
          <h2 className="mt-2 font-serif text-3xl tracking-tight">
            {inspection ? (inspection.signatureValid ? 'Checks out' : 'Failed') : 'Checking…'}
          </h2>
          {inspectError ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {inspectError}
            </p>
          ) : null}
          {senderFace && sealedFor ? (
            <div className="mt-4 flex flex-col gap-4">
              <div
                className={
                  inspection?.signatureValid
                    ? 'rounded-xl border border-emerald-300/30 bg-emerald-300/10 p-4'
                    : 'rounded-xl border border-white/10 p-4'
                }
              >
                <p className="font-mono text-[11px] tracking-[0.16em] text-emerald-200">
                  {inspection?.signatureValid ? 'SIGNATURE VERIFIED' : 'SIGNATURE NOT VERIFIED'}
                </p>
                <p className="mt-2 text-sm">Sent by</p>
                <div className="mt-3">
                  <FingerprintFace face={senderFace} size="sm" />
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                Sealed for <span className="font-mono text-foreground">{sealedFor.code}</span>. That code matches the
                lock on the left. The private key for it is not in this page, not on a server, and not in the git
                history.
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">Verifying the SLH-DSA signature…</p>
          )}
        </article>
      </section>

      <section className="rounded-2xl border border-white/10 p-5">
        <h2 className="font-serif text-3xl tracking-tight">What you are looking at</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Stat label="Envelope" value={`${publicChallenge.bytes.envelope.toLocaleString('en-US')} B`} />
          <Stat label="SLH-DSA signature" value={`${publicChallenge.bytes.signature.toLocaleString('en-US')} B`} />
          <Stat label="ML-KEM ciphertext" value={`${publicChallenge.bytes.kemCiphertext.toLocaleString('en-US')} B`} />
        </div>
        <ul className="mt-5 flex flex-wrap gap-2">
          {Object.values(publicChallenge.algorithms).map((name) => (
            <li key={name} className="rounded-full border border-white/10 px-3 py-1 font-mono text-[11px]">
              {name}
            </li>
          ))}
        </ul>
        <p className="mt-5 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          The plaintext contains a claim code that is not published. Opening the seal means recovering that sentence
          without the recipient private key. The same hybrid is used for ordinary notes: ML-KEM-768 and X25519 shared
          secrets are both fed into HKDF-SHA256, and that key encrypts the body with AES-256-GCM. The signature is
          SLH-DSA-SHA2-128f over the transcript.
        </p>
        <p className="mt-3 break-all font-mono text-[11px] text-muted-foreground">
          {publicChallenge.envelope.slice(0, 96)}…
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button type="button" onClick={() => void copyLink()}>
            {copied ? 'Copied' : 'Copy challenge link'}
          </Button>
          <Button type="button" variant="outline" onClick={tryOpen}>
            Try with the keys on this device
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/app">Open the app</Link>
          </Button>
        </div>
        {attempt ? (
          <p role="alert" className="mt-4 text-sm text-foreground">
            {attempt}
          </p>
        ) : null}
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-lg">{value}</p>
    </div>
  )
}
