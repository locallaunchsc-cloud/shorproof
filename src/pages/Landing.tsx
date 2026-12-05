import { useEffect } from 'react'
import { Link } from 'react-router'
import { FingerprintFace, type FingerprintFaceData } from '@/components/FingerprintFace.tsx'
import { SizeChart } from '@/components/SizeChart.tsx'
import { Button } from '@/components/ui/button.tsx'

const EXAMPLE_FACE: FingerprintFaceData = {
  code: 'SP-7K2M-9QHC-P4VX-3N8D',
  emojis: ['🦉', '🌙', '🔑', '🪐'],
  cells: [
    'hsl(48 70% 52%)',
    'hsl(168 62% 48%)',
    'hsl(262 58% 58%)',
    'hsl(18 72% 54%)',
    'hsl(200 64% 50%)',
    'hsl(82 70% 52%)',
    'hsl(330 55% 56%)',
    'hsl(140 50% 46%)',
    'hsl(28 68% 52%)',
    'hsl(230 60% 58%)',
    'hsl(92 66% 50%)',
    'hsl(188 58% 46%)',
    'hsl(12 70% 52%)',
    'hsl(270 48% 54%)',
    'hsl(55 72% 50%)',
    'hsl(150 54% 44%)',
  ],
}

const PILLS = ['ML-KEM-768', 'X25519', 'HKDF-SHA256', 'AES-256-GCM', 'SLH-DSA-SHA2-128f']

export function Landing() {
  useEffect(() => {
    document.title = 'ShorProof — notes designed to resist quantum attacks'
  }, [])

  return (
    <div>
      <section className="mx-auto grid max-w-5xl items-center gap-16 px-5 pt-20 pb-24 lg:grid-cols-[1.15fr_0.85fr] lg:pt-28">
        <div>
          <p className="font-mono text-[11px] tracking-[0.22em] text-primary">FIPS 203 · FIPS 205 · IN THIS BROWSER</p>
          <h1 className="mt-5 max-w-xl text-5xl leading-[1.02] font-medium tracking-tight text-balance sm:text-7xl">
            Messages designed to resist <em className="font-serif text-primary italic">quantum attacks</em>.
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            NIST post-quantum standards, sealed in this browser. The ciphertext is the link. No account. No server.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button className="h-12 px-6 text-base" asChild>
              <Link to="/app">Create an identity</Link>
            </Button>
            <Button variant="outline" className="h-12 px-6 text-base" asChild>
              <Link to="/crack">Crack the challenge</Link>
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-2">
            {PILLS.map((pill) => (
              <li
                key={pill}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] tracking-wide text-foreground"
              >
                {pill}
              </li>
            ))}
          </ul>
        </div>

        <aside className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 shadow-[0_24px_80px_-36px_rgba(0,0,0,0.8)] sm:p-8">
          <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.16em] text-muted-foreground">
            <span>INCOMING</span>
            <span>EXAMPLE</span>
          </div>
          <div className="mt-5 rounded-2xl border border-white/10 p-4">
            <p className="text-[11px] tracking-[0.22em] text-primary">VERIFIED</p>
            <p className="mt-2 text-sm text-muted-foreground">Sent by</p>
            <div className="mt-3">
              <FingerprintFace face={EXAMPLE_FACE} size="sm" />
            </div>
          </div>
          <blockquote className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
            The old radio tower. Come alone. Bring the fingerprint.
          </blockquote>
          <p className="mt-5 text-xs text-muted-foreground">An illustration. Not a live key.</p>
        </aside>
      </section>

      <section id="how" className="scroll-mt-20 border-t border-white/10">
        <div className="mx-auto grid max-w-5xl gap-12 px-5 py-24 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="font-mono text-[11px] tracking-[0.18em] text-primary">HARVEST NOW, DECRYPT LATER</p>
            <h2 className="mt-4 text-4xl font-medium tracking-tight sm:text-5xl">Save the ciphertext. Wait for the machine.</h2>
          </div>
          <p className="text-base leading-relaxed text-muted-foreground">
            Someone can record ciphertext today and wait. Shor's algorithm will open RSA and elliptic-curve recordings.
            ML-KEM-768 and SLH-DSA are designed so a recording made today is not automatically readable later.
          </p>
        </div>
      </section>

      <section className="border-t border-white/10">
        <div className="mx-auto max-w-5xl px-5 py-24">
          <div className="grid gap-12 lg:grid-cols-3">
            <Step n="01" title="Make a key" body="Three keypairs. They stay on this device." />
            <Step n="02" title="Seal a note" body="Paste their link. You get one sealed link back." />
            <Step n="03" title="They open it" body="Their key reads it. The grid names the sender." />
          </div>
        </div>
      </section>

      <section id="sizes" className="scroll-mt-20 border-t border-white/10">
        <div className="mx-auto max-w-5xl px-5 py-24">
          <div className="max-w-xl">
            <p className="font-mono text-[11px] tracking-[0.18em] text-primary">SIZE</p>
            <h2 className="mt-4 text-4xl font-medium tracking-tight sm:text-5xl">The locks, on a log scale.</h2>
            <p className="mt-4 text-muted-foreground">The signature is the bulky part. Shor's algorithm breaks the smaller classical keys.</p>
          </div>
          <div className="mt-12 rounded-2xl border border-white/10 p-6 sm:p-8">
            <SizeChart />
          </div>
        </div>
      </section>

      <section className="border-t border-white/10">
        <div className="mx-auto grid max-w-5xl gap-12 px-5 py-24 lg:grid-cols-2">
          <div>
            <p className="font-mono text-[11px] tracking-[0.18em] text-primary">HYBRID ON PURPOSE</p>
            <h2 className="mt-4 text-4xl font-medium tracking-tight sm:text-5xl">Two shared secrets. One AES key.</h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              HKDF mixes an ML-KEM secret and an X25519 secret. Learning only one is not enough for the AES key, if the
              other stays unguessable. X25519 is there so a surprise in ML-KEM is not the only line.
            </p>
          </div>
          <ol className="flex flex-col gap-3 font-mono text-sm">
            <Flow step="1" text="ML-KEM-768 encapsulate → shared secret A" />
            <Flow step="2" text="Ephemeral X25519 → shared secret B" />
            <Flow step="3" text="HKDF-SHA256(A ∥ B) → AES-256 key" />
            <Flow step="4" text="AES-256-GCM encrypts the note" />
            <Flow step="5" text="SLH-DSA-SHA2-128f signs the transcript" />
          </ol>
        </div>
      </section>

      <section id="limits" className="scroll-mt-20 border-t border-white/10">
        <div className="mx-auto max-w-5xl px-5 py-24">
          <p className="font-mono text-[11px] tracking-[0.18em] text-primary">BEFORE YOU TRUST IT</p>
          <h2 className="mt-4 max-w-2xl text-4xl font-medium tracking-tight sm:text-5xl">Honest limits.</h2>
          <div className="mt-12 divide-y divide-white/10 border-y border-white/10">
            <Caveat
              title="NIST standards, not a new cipher"
              body="The primitives are NIST and RFC standards from the noble libraries. This app only wires them."
            />
            <Caveat
              title="Unaudited hobby project"
              body="The composition has not been audited. There is no recovery service."
            />
            <Caveat
              title="Keys sit in the browser"
              body="localStorage is not a vault. A 2-of-3 backup splits an AES key: one share reveals nothing, any two restore it."
            />
            <Caveat
              title="Fingerprints are the introduction"
              body="Compare the grid on a channel you already trust. The app will sign whatever key you paste."
            />
            <Caveat
              title="Signatures travel with the link"
              body="Anyone with the link can check who signed, and can forward that proof."
            />
            <Caveat
              title="The links are long"
              body="Signatures are 17,088 bytes, so links are long. Copy them. A post will not hold one."
            />
          </div>
        </div>
      </section>
    </div>
  )
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <article>
      <p className="font-mono text-xs text-primary">{n}</p>
      <h3 className="mt-3 text-2xl font-medium tracking-tight">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </article>
  )
}

function Flow({ step, text }: { step: string; text: string }) {
  return (
    <li className="flex items-center gap-4 border-b border-white/10 py-3 font-mono text-sm last:border-0">
      <span className="text-primary">{step}</span>
      <span>{text}</span>
    </li>
  )
}

function Caveat({ title, body }: { title: string; body: string }) {
  return (
    <article className="grid gap-2 py-6 sm:grid-cols-[16rem_1fr] sm:gap-8">
      <h3 className="text-lg font-medium tracking-tight">{title}</h3>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
    </article>
  )
}
