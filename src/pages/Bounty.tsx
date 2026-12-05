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
    <div className="mx-auto flex max-w-2xl flex-col px-5 pt-16 pb-28">
      <p className="text-[11px] tracking-[0.22em] text-primary">PUBLIC CHALLENGE</p>
      <h1 className="mt-4 text-5xl font-medium tracking-tight sm:text-6xl">Crack this.</h1>
      <p className="mt-4 text-base text-muted-foreground">A sealed note. The private key is not on this page.</p>

      <p className="mt-12 text-[11px] tracking-[0.22em] text-muted-foreground">PRIZE</p>
      <p className="mt-2 text-4xl font-medium tracking-tight text-primary sm:text-5xl">{BOUNTY.prizeLabel}</p>
      <p className="mt-3 text-sm text-muted-foreground">{BOUNTY.claimInstructions}</p>

      <div className="mt-12">
        <p className="text-sm text-muted-foreground">Sealed for</p>
        <div className="mt-4">
          <Fingerprint identity={recipient} />
        </div>
        <p className="mt-3 break-all font-mono text-[11px] text-muted-foreground">{recipientFace.hex}</p>
      </div>

      <div className="mt-12 border-t border-white/10 pt-10">
        {inspectError ? (
          <p role="alert" className="text-sm text-destructive">
            {inspectError}
          </p>
        ) : null}
        {senderFace && sealedFor ? (
          <>
            <p className={`text-[11px] tracking-[0.22em] ${inspection?.signatureValid ? 'text-primary' : 'text-destructive'}`}>
              {inspection?.signatureValid ? 'VERIFIED' : 'NOT VERIFIED'}
            </p>
            <h2 className="mt-3 text-3xl font-medium tracking-tight">
              {inspection?.signatureValid ? 'Signature checks out.' : 'Signature failed.'}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">Sent by this fingerprint. Sealed for {sealedFor.code}.</p>
            <div className="mt-6">
              <FingerprintFace face={senderFace} size="sm" />
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Checking the signature…</p>
        )}
      </div>

      <dl className="mt-12 grid grid-cols-3 gap-4 border-t border-white/10 pt-8 text-sm">
        <Stat label="Envelope" value={`${publicChallenge.bytes.envelope.toLocaleString('en-US')} B`} />
        <Stat label="Signature" value={`${publicChallenge.bytes.signature.toLocaleString('en-US')} B`} />
        <Stat label="ML-KEM" value={`${publicChallenge.bytes.kemCiphertext.toLocaleString('en-US')} B`} />
      </dl>
      <p className="mt-6 text-sm text-muted-foreground">The claim code is inside the ciphertext. It is not published.</p>
      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        <Button type="button" className="h-11 px-5" onClick={() => void copyLink()}>
          {copied ? 'Copied' : 'Copy challenge link'}
        </Button>
        <Button type="button" variant="outline" className="h-11 px-5" onClick={tryOpen}>
          Try with this device
        </Button>
        <Button variant="ghost" className="h-11" asChild>
          <Link to="/app">Open the app</Link>
        </Button>
      </div>
      {attempt ? (
        <p role="alert" className="mt-4 text-sm">
          {attempt}
        </p>
      ) : null}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-mono text-sm">{value}</dd>
    </div>
  )
}
