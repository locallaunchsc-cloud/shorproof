# ShorProof

Notes designed to resist quantum attacks.

ShorProof is built on the new NIST post-quantum standards. It seals a note in the browser and puts the ciphertext in a link. There is no account and no server. The name is a nod to Peter Shor's algorithm, which breaks the RSA and elliptic-curve locks on today's mail. The math in this app is ML-KEM-768 and SLH-DSA, with an X25519 hybrid so the AES key is derived from both shared secrets.

![Landing page](docs/screenshots/landing.png)

![Sealing a note](docs/screenshots/send.png)

![Opening a note](docs/screenshots/receive.png)

![Crack this challenge](docs/screenshots/bounty.png)

## Run it

```bash
npm install
npm test
npm run dev
```

The dev server is [http://127.0.0.1:47321](http://127.0.0.1:47321).

`npm run build` writes a static site to `dist/`. `npm run preview` serves that build.

## What you can do

1. **Create an identity.** One click generates an ML-KEM-768 keypair, an X25519 keypair, and an SLH-DSA-SHA2-128f keypair. They stay in `localStorage`. You get a public link, a copyable public-key blob, and a color-grid fingerprint.
2. **Seal a note.** Paste someone else's public link, write, and the app returns one long link. The message is inside the URL fragment. Copy it, or open a post on X with the intro already written. The link itself is too long for a post, so Share copies it for you to paste.
3. **Open a note.** Anyone can check the signature. Only the matching identity can read the text. A verified message shows the sender's fingerprint. A bad signature is loud, and a damaged ciphertext does not open.
4. **Export and import.** The identity file is JSON with no password. The app says so before you download it. Two people, or two identities on one machine, is export, replace, send, import, open.
5. **Split a backup.** Three shares, any two restore the identity. The app encrypts the identity with a random AES-256-GCM key and splits that key, 2 of 3, with Shamir's secret sharing over GF(256). One share does not reveal the key. The labels are This device, Friend, and Paper. The paper share has a printable view.

The short code (`SP-7K2M-…`) is a check, not a key. Compare the grid with the other person on a channel you already trust.

## How a message is built

Nothing here is a new cipher. `src/crypto/protocol.ts` calls four libraries and records the bytes:

| Step | What | Standard |
| --- | --- | --- |
| Key encapsulation | ML-KEM-768 | FIPS 203 |
| Second shared secret | Ephemeral X25519 against the recipient's static key | RFC 7748 |
| Key mixing | HKDF-SHA256, IKM = ML-KEM secret ‖ X25519 secret, 32-byte output | RFC 5869 |
| Encryption | AES-256-GCM, fresh 12-byte nonce, associated data over the sender, recipient fingerprint, KEM ciphertext, and nonce | NIST SP 800-38D |
| Signature | SLH-DSA-SHA2-128f over the transcript, context `ShorProof-v1` | FIPS 205 |

Both shared secrets go into HKDF. The design goal is that learning only one of them is not enough to recover the AES key, assuming HKDF-SHA256 behaves as a PRF and the other secret stays unguessable. X25519 is not post-quantum. It is included so a surprise in ML-KEM is not the only line of defense. A quantum attack on X25519 would still leave ML-KEM in place.

The combiner is concatenation into HKDF.

Each note uses a fresh ML-KEM encapsulation and a fresh X25519 ephemeral. A stolen signing key does not decrypt old notes. The recipient's decapsulation keys do.

The signature parameter set is **SLH-DSA-SHA2-128f**. On a fast laptop the small set, SHA2-128s, can take about a second to sign in pure JavaScript, and its signatures are 7,856 bytes. The fast set signs in tens of milliseconds and the signature is **17,088 bytes**. Links are long because of that. Verification is quick, so opening a note does not sit and spin.

Public identity links carry the encapsulation key (1,184 bytes), the X25519 public key (32), and the SLH-DSA public key (32). The fingerprint is SHA-256 of that bundle, drawn as four emoji and a 4×4 color grid, plus a Crockford base32 code.

Libraries, pinned in `package.json`:

- `@noble/post-quantum` for ML-KEM-768 and SLH-DSA
- `@noble/curves` for X25519
- `@noble/hashes` for HKDF-SHA256
- `@noble/ciphers` for AES-256-GCM

## Harvest now, decrypt later

Someone can record ciphertext today and wait. When a cryptographically relevant quantum computer exists, Shor's algorithm recovers private keys for RSA and elliptic curves, and the old recordings open. Post-quantum encapsulation is designed to resist that attack, so a recording made today is not automatically readable later. ShorProof uses that encapsulation for the note itself, and a hash-based signature so the recipient can see who sent it.

The landing page draws key and ciphertext sizes on a log scale next to RSA-2048, P-256, and Ed25519. The classical objects are smaller. Shor's algorithm breaks them. The SLH-DSA public key is 32 bytes. The signature is the bulky part.

## Keys

Keys are generated with the library's CSPRNG and stored only in `localStorage` under `shorproof.identity.v1`. Export writes `shorproof-identity.json`. Import reads that file, derives the public keys again, and checks the fingerprint stored in the file.

The file has no password. Anyone who has it can read notes sealed to you and can sign as you. Do not email it, paste it into chat, or commit it.

Split backup does not cut that JSON file into three pieces. It encrypts a compact form of the secret keys with a fresh AES-256-GCM key, then splits that 32-byte key into 3 shares with the `shamir-secret-sharing` package (Shamir over GF(256), audited by Cure53 and Zellic). Each share carries the ciphertext, one share of the key, a checksum, and the fingerprint. Any single share is independent of the key. Any 2 of the 3 rebuild it, and the app checks the fingerprint before loading the identity. The share is long, because the encrypted ML-KEM secret key is on it, so the QR code is dense. Copying the text is the reliable path. Printing is there for the paper share.

## Crack this

`/crack` shows a real ciphertext sealed to a key that is not in the page. The plaintext contains a claim code. The signature can be checked by anyone. Decrypting it means recovering that sentence without the private key.

The prize label and the claim instructions live in one file:

```ts
// src/challenge/constants.ts
export const BOUNTY = {
  prizeLabel: 'Prize not set',
  claimInstructions: '…',
}
```

The shipped page says **Prize not set**. Fill that in yourself. This repo does not invent a reward.

Generate a challenge you can actually pay out on:

```bash
npm run generate-challenge
```

That writes:

- `src/challenge/publicChallenge.json` — public keys, fingerprint, and ciphertext. Commit this.
- `challenge-secret.json` — the recipient private key and the claim code. It is gitignored. Keep it offline. Do not deploy it.

The challenge already in the repo is a real seal, so the page renders. Its private key is not in git. Run the script yourself before you offer a prize, or you will not be able to check a claim.

## Deploy

The site is a static Vite build. [Vercel](https://vercel.com) picks that up from `vercel.json` (`framework: vite`, output `dist`). No environment variables.

```bash
npm install
npm test
npm run build
```

Connect the repository in the Vercel dashboard, or use the Vercel CLI from a machine where you are logged in. SPA routes (`/app`, `/crack`) rewrite to `index.html`. Ciphertext and public keys stay in the URL fragment, so they are not sent to the host as a path.

## Tests

```bash
npm test
```

Vitest covers the two-identity round trip, a second seal of the same text, the wrong recipient, a flipped ciphertext byte, a flipped ML-KEM ciphertext byte, a flipped signature byte (plaintext still shown, signature flagged), empty and oversized messages, public and ciphertext links, identity export and import, a stable fingerprint, and the published challenge. The challenge test checks the signature and refuses the file if a private key or the claim sentence leaked into it. Share tests cover every pair of a 2-of-3 backup, a single share failing, and a tampered share failing its checksum or the fingerprint check.

## Honest limits

- This is an unaudited hobby project. The noble libraries implement the primitives. The way this app wires them has not been reviewed.
- `localStorage` is not a vault. A malicious script on this origin can read the keys. The export file is not encrypted. There is no recovery service.
- A 2-of-3 backup splits the AES key that wraps the identity. One share does not reveal that key. Two shares restore the identity. That does not audit the rest of the app.
- Deployed pages send a Content-Security-Policy, `nosniff`, `no-referrer`, and frame blocking. The dev server also refuses to serve `challenge-secret.json`.
- The app will sign whatever public key you paste. The fingerprint is how you know it is the right person.
- The signature is public and transferable. Anyone with the link can check who signed, and can forward that proof.
- SLH-DSA-SHA2-128f signatures make links tens of kilobytes. Browsers will open them. A social post will not hold them.
- Do not put a note here that you cannot afford to lose.

## License

[MIT](LICENSE).
