import { randomBytes } from '@noble/ciphers/utils.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bytesToBase64Url } from '../src/crypto/bytes.ts'
import { exportIdentityJson } from '../src/crypto/identityFile.ts'
import { visualFingerprint } from '../src/crypto/fingerprint.ts'
import {
  KEM_CIPHERTEXT_BYTES,
  SIGNATURE_BYTES,
  SIGNATURE_NAME,
  encodePublic,
  generateIdentity,
  seal,
} from '../src/crypto/protocol.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const publicPath = resolve(root, 'src/challenge/publicChallenge.json')
const secretPath = resolve(root, 'challenge-secret.json')

const recipient = generateIdentity()
const sender = generateIdentity()
const claim = bytesToBase64Url(randomBytes(16))
const plaintext = `ShorProof challenge. If you can read this, you opened an ML-KEM-768 and X25519 seal without the private key. Claim code: ${claim}`
const envelope = seal(plaintext, sender, recipient.public)
const recipientFace = visualFingerprint(recipient.public)
const senderFace = visualFingerprint(sender.public)

const published = {
  v: 1,
  createdAt: new Date().toISOString(),
  algorithms: {
    kem: 'ML-KEM-768',
    classical: 'X25519',
    kdf: 'HKDF-SHA256',
    aead: 'AES-256-GCM',
    signature: SIGNATURE_NAME,
  },
  recipient: {
    code: recipientFace.code,
    hex: recipientFace.hex,
    publicBundle: bytesToBase64Url(encodePublic(recipient.public)),
  },
  senderCode: senderFace.code,
  senderHex: senderFace.hex,
  envelope: bytesToBase64Url(envelope),
  bytes: {
    envelope: envelope.length,
    signature: SIGNATURE_BYTES,
    kemCiphertext: KEM_CIPHERTEXT_BYTES,
  },
}

const secret = {
  shorproof: 'challenge-secret',
  warning:
    'PRIVATE. This file opens the public challenge and reveals the claim code. It is gitignored. Do not commit it, paste it, or ship it to the website.',
  createdAt: published.createdAt,
  plaintext,
  claimCode: claim,
  recipientCode: recipientFace.code,
  recipientIdentity: JSON.parse(exportIdentityJson(recipient)) as unknown,
}

mkdirSync(dirname(publicPath), { recursive: true })
writeFileSync(publicPath, `${JSON.stringify(published, null, 2)}\n`)
writeFileSync(secretPath, `${JSON.stringify(secret, null, 2)}\n`)

console.log(`Public challenge: ${publicPath}`)
console.log(`Private key (gitignored): ${secretPath}`)
console.log(`Recipient fingerprint: ${recipientFace.code}`)
console.log(`Signer fingerprint: ${senderFace.code}`)
console.log(`Envelope bytes: ${envelope.length}`)
console.log('The claim code and private key were written only to the gitignored file.')
