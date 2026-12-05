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
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-16 lg:grid-cols-[1.15fr_0.85fr] lg:pt-20">
        <div>
          <p className="font-mono text-[11px] tracking-[0.22em] text-primary">FIPS 203 · FIPS 205 · IN THIS BROWSER</p>
          <h1 className="mt-4 max-w-xl font-serif text-5xl leading-[0.92] tracking-tight text-balance sm:text-7xl">
            Messages designed to resist <em className="text-primary italic">quantum attacks</em>.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Built on the new NIST post-quantum standards. Shor's algorithm will break the RSA and elliptic-curve
            locks on today's mail. ShorProof seals a note with ML-KEM-768 and SLH-DSA, adds a classical X25519 lock,
            and puts the ciphertext in a link. No account. No server.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button className="h-12 px-5 text-base" asChild>
              <Link to="/app">Create an identity</Link>
            </Button>
            <Button variant="outline" className="h-12 px-5 text-base" asChild>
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

        <aside className="rounded-3xl bg-card p-5 ring-1 ring-foreground/10 sm:p-6">
          <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.16em] text-muted-foreground">
            <span>INCOMING</span>
            <span>EXAMPLE</span>
          </div>
          <div className="mt-4 rounded-2xl border border-emerald-300/30 bg-emerald-300/10 p-4">
            <p className="font-mono text-[11px] tracking-[0.18em] text-emerald-200">SIGNATURE VERIFIED</p>
            <p className="mt-2 text-sm text-foreground">Sent by</p>
            <div className="mt-3">
              <FingerprintFace face={EXAMPLE_FACE} size="sm" />
            </div>
          </div>
          <blockquote className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
            The old radio tower. Come alone. Bring the fingerprint.
          </blockquote>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            A picture of the receive screen. The grid above is an illustration, not a live key.
          </p>
        </aside>
      </section>

      <section id="how" className="scroll-mt-20 border-t border-white/10">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="font-mono text-[11px] tracking-[0.18em] text-primary">HARVEST NOW, DECRYPT LATER</p>
            <h2 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">Save the ciphertext. Wait for the machine.</h2>
          </div>
          <div className="flex flex-col gap-4 text-base leading-relaxed text-muted-foreground">
            <p>
              A patient adversary can record encrypted traffic today and store it. When a cryptographically relevant
              quantum computer exists, Shor's algorithm recovers the private keys behind RSA and elliptic curves, and
              those old recordings open.
            </p>
            <p>
              Post-quantum locks are designed to resist that kind of attack, so a recording made today is not automatically
              readable later. ShorProof encapsulates each
              note with ML-KEM-768, FIPS 203, and signs it with SLH-DSA, FIPS 205. The name is a nod to Peter Shor. The
              math is the math NIST already standardized.
            </p>
          </div>
        </div>
      </section>

      <section className="border-t border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="grid gap-8 lg:grid-cols-3">
            <Step n="01" title="Make a key" body="One click generates the three keypairs. They stay in localStorage on this device. You get a link and a color grid." />
            <Step n="02" title="Seal a note" body="Paste their public link and write. ShorProof encrypts the note and signs the ciphertext. You get one long link." />
            <Step n="03" title="They open it" body="Their private key unwraps the text. A badge names the sender by fingerprint, or it fails loudly." />
          </div>
        </div>
      </section>

      <section id="sizes" className="scroll-mt-20 border-t border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] tracking-[0.18em] text-primary">SIZE</p>
            <h2 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">The locks, on a log scale.</h2>
            <p className="mt-4 text-muted-foreground">
              Bars are logarithmic, so the small keys stay visible next to a 17,088-byte signature. SLH-DSA public keys
              are tiny. The signature is the bulky part. RSA and elliptic curves are smaller, and Shor's algorithm
              breaks them.
            </p>
          </div>
          <div className="mt-8 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-6">
            <SizeChart />
          </div>
        </div>
      </section>

      <section className="border-t border-white/10">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-2">
          <div>
            <p className="font-mono text-[11px] tracking-[0.18em] text-primary">HYBRID ON PURPOSE</p>
            <h2 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">Two shared secrets. One AES key.</h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              ML-KEM-768 produces a shared secret. An ephemeral X25519 exchange produces another. HKDF-SHA256 mixes
              both into the AES-256-GCM key that hides the note. The design goal is that learning only one of those
              secrets is not enough to recover the message, assuming HKDF behaves as a PRF and the other secret stays
              unguessable. X25519 is included so a surprise in ML-KEM is not the only line of defense. A quantum attack
              on X25519 would still leave ML-KEM in place.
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
        <div className="mx-auto max-w-6xl px-4 py-16">
          <p className="font-mono text-[11px] tracking-[0.18em] text-primary">BEFORE YOU TRUST IT</p>
          <h2 className="mt-3 max-w-2xl font-serif text-4xl tracking-tight sm:text-5xl">Honest limits.</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Caveat
              title="NIST standards, not a new cipher"
              body="ML-KEM-768 is FIPS 203. SLH-DSA is FIPS 205. AES-256-GCM is SP 800-38D. HKDF is RFC 5869. X25519 is RFC 7748. The primitives come from the noble libraries. This app only wires them together."
            />
            <Caveat
              title="Unaudited hobby project"
              body="The composition has not been audited. Do not put something here that you cannot afford to lose. There is no recovery service and no account."
            />
            <Caveat
              title="Keys sit in the browser"
              body="localStorage is not an encrypted vault. A malicious script on this origin could read the keys. The export file has no password. Split backup makes 3 shares of an AES key wrapped around the identity: any one share reveals nothing about that key, and any 2 restore it. Keep exports and shares offline."
            />
            <Caveat
              title="Fingerprints are the introduction"
              body="Compare the color grid with the other person on a channel you already trust. ShorProof will sign whatever public key you paste. It cannot know you pasted the right one."
            />
            <Caveat
              title="Signatures travel with the link"
              body="Anyone who has the link can check who signed it, and can forward that proof. SLH-DSA here is not a deniable signature. The recipient's private key, stolen later, still opens old notes. The sender's signing key does not."
            />
            <Caveat
              title="The links are long"
              body="SLH-DSA-SHA2-128f signatures are 17,088 bytes, so a sealed link is tens of kilobytes. The smaller 128s parameter set signs much more slowly in pure JavaScript, so this app uses the fast set. Copy the link. A post on X will not fit it."
            />
          </div>
        </div>
      </section>
    </div>
  )
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <article className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <p className="font-mono text-xs text-primary">{n}</p>
      <h3 className="mt-3 font-serif text-3xl tracking-tight">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </article>
  )
}

function Flow({ step, text }: { step: string; text: string }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
        {step}
      </span>
      <span>{text}</span>
    </li>
  )
}

function Caveat({ title, body }: { title: string; body: string }) {
  return (
    <article className="rounded-2xl border border-white/10 p-5">
      <h3 className="font-serif text-2xl tracking-tight">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </article>
  )
}
