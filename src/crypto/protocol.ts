/**
 * ShorProof message format, version 1.
 *
 * Nothing here is a new cipher. The operations are:
 *
 * 1. ML-KEM-768 (FIPS 203) encapsulation to the recipient.
 * 2. Ephemeral X25519 (RFC 7748) Diffie-Hellman with the recipient's static key.
 *    Low-order public keys are rejected by @noble/curves.
 * 3. HKDF-SHA256 (RFC 5869) with IKM = mlkem_shared_secret || x25519_shared_secret,
 *    producing a 32-byte AES-256 key. Both secrets go in. Learning only one of
 *    them does not reveal the AES key, assuming HKDF-SHA256 behaves as a PRF
 *    and the other secret is unguessable.
 * 4. AES-256-GCM (NIST SP 800-38D) with a fresh 12-byte nonce and associated
 *    data that binds the sender, recipient fingerprint, KEM ciphertext, and nonce.
 * 5. SLH-DSA-SHA2-128f (FIPS 205) over the transcript, with context
 *    "ShorProof-v1". The fast parameter set is used because the small set
 *    (128s) can take around a second to sign in pure JavaScript. The cost is
 *    a 17,088-byte signature.
 *
 * The recipient's long-term keys decrypt. The sender's SLH-DSA key signs.
 * Each message uses a fresh ML-KEM encapsulation and a fresh X25519 ephemeral,
 * so the sender's signing key, stolen later, does not decrypt old ciphertext.
 * The recipient's decapsulation keys do.
 */

import { gcm } from '@noble/ciphers/aes.js'
import { randomBytes } from '@noble/ciphers/utils.js'
import { x25519 } from '@noble/curves/ed25519.js'
import { hkdf } from '@noble/hashes/hkdf.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { utf8ToBytes } from '@noble/hashes/utils.js'
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js'
import { slh_dsa_sha2_128f } from '@noble/post-quantum/slh-dsa.js'
import { equalBytes } from '@noble/post-quantum/utils.js'
import { base64UrlToBytes, bytesToBase64Url, bytesToUtf8, concatBytes, copyBytes, wipe } from './bytes.ts'

export const PROTOCOL_VERSION = 1
export const SIGNATURE_NAME = 'SLH-DSA-SHA2-128f'
export const KEM_NAME = 'ML-KEM-768'

const CONTEXT = utf8ToBytes('ShorProof-v1')
export const SIGNING_CONTEXT = CONTEXT
const HKDF_INFO = utf8ToBytes('ShorProof-v1|ML-KEM-768|X25519|HKDF-SHA256|AES-256-GCM')
const SALT_LABEL = utf8ToBytes('ShorProof-v1-hkdf-salt')
const AAD_LABEL = utf8ToBytes('ShorProof-v1-aad')
const TRANSCRIPT_LABEL = utf8ToBytes('ShorProof-v1-transcript')
const PUB_MAGIC = utf8ToBytes('SPID')
const MSG_MAGIC = utf8ToBytes('SPM1')

const EK = 1184
const X25519_LEN = 32
const VK = 32
const FP = 32
const KEM_CT = 1088
const SS = 32
const NONCE = 12
const SIG = 17088
const SK_MLKEM = 2400
const SK_SLH = 64
const MAX_PLAINTEXT = 8000
const MAX_ENVELOPE = 64 * 1024

const PUB_LEN = PUB_MAGIC.length + 1 + EK + X25519_LEN + VK
const HEADER_LEN =
  MSG_MAGIC.length + 1 + EK + X25519_LEN + VK + FP + KEM_CT + X25519_LEN + NONCE + SIG

function requireLength(name: string, actual: number | undefined, expected: number): void {
  if (actual !== expected) {
    throw new Error(`ShorProof expected ${name} to be ${expected} bytes, the library reports ${String(actual)}.`)
  }
}

requireLength('ML-KEM-768 public key', ml_kem768.lengths.publicKey, EK)
requireLength('ML-KEM-768 secret key', ml_kem768.lengths.secretKey, SK_MLKEM)
requireLength('ML-KEM-768 ciphertext', ml_kem768.lengths.cipherText, KEM_CT)
requireLength('SLH-DSA-SHA2-128f public key', slh_dsa_sha2_128f.lengths.publicKey, VK)
requireLength('SLH-DSA-SHA2-128f secret key', slh_dsa_sha2_128f.lengths.secretKey, SK_SLH)
requireLength('SLH-DSA-SHA2-128f signature', slh_dsa_sha2_128f.lengths.signature, SIG)
requireLength('X25519 public key', x25519.lengths.publicKey, X25519_LEN)
requireLength('X25519 secret key', x25519.lengths.secretKey, X25519_LEN)

export type ProtocolErrorCode = 'format' | 'integrity' | 'recipient' | 'size' | 'input'

export class ProtocolError extends Error {
  readonly code: ProtocolErrorCode

  constructor(code: ProtocolErrorCode, message: string) {
    super(message)
    this.name = 'ProtocolError'
    this.code = code
  }
}

export type PublicIdentity = {
  mlkemPublic: Uint8Array
  x25519Public: Uint8Array
  slhPublic: Uint8Array
}

export type SecretIdentity = {
  createdAt: string
  mlkemSecret: Uint8Array
  x25519Secret: Uint8Array
  slhSecret: Uint8Array
  public: PublicIdentity
}

export type OpenedMessage = {
  plaintext: string
  signatureValid: boolean
  sender: PublicIdentity
  recipientFingerprint: Uint8Array
}

export type EnvelopeInspection = {
  sender: PublicIdentity
  recipientFingerprint: Uint8Array
  signatureValid: boolean
  ciphertextBytes: number
  signatureBytes: number
  totalBytes: number
}

export function generateIdentity(createdAt = new Date().toISOString()): SecretIdentity {
  const mlkem = ml_kem768.keygen()
  const curve = x25519.keygen()
  const slh = slh_dsa_sha2_128f.keygen()
  return {
    createdAt,
    mlkemSecret: copyBytes(mlkem.secretKey),
    x25519Secret: copyBytes(curve.secretKey),
    slhSecret: copyBytes(slh.secretKey),
    public: {
      mlkemPublic: copyBytes(mlkem.publicKey),
      x25519Public: copyBytes(curve.publicKey),
      slhPublic: copyBytes(slh.publicKey),
    },
  }
}

export function identityFromSecrets(input: {
  createdAt?: string
  mlkemSecret: Uint8Array
  x25519Secret: Uint8Array
  slhSecret: Uint8Array
}): SecretIdentity {
  if (input.mlkemSecret.length !== SK_MLKEM || input.x25519Secret.length !== X25519_LEN || input.slhSecret.length !== SK_SLH) {
    throw new ProtocolError('input', 'This identity file does not contain ShorProof secret keys.')
  }
  let mlkemPublic: Uint8Array
  let x25519Public: Uint8Array
  let slhPublic: Uint8Array
  try {
    mlkemPublic = copyBytes(ml_kem768.getPublicKey(input.mlkemSecret))
    x25519Public = copyBytes(x25519.getPublicKey(input.x25519Secret))
    slhPublic = copyBytes(slh_dsa_sha2_128f.getPublicKey(input.slhSecret))
  } catch {
    throw new ProtocolError('input', 'This identity file does not contain usable secret keys.')
  }
  if (mlkemPublic.length !== EK || x25519Public.length !== X25519_LEN || slhPublic.length !== VK) {
    throw new ProtocolError('input', 'Derived public keys had an unexpected length.')
  }
  return {
    createdAt: input.createdAt ?? new Date().toISOString(),
    mlkemSecret: copyBytes(input.mlkemSecret),
    x25519Secret: copyBytes(input.x25519Secret),
    slhSecret: copyBytes(input.slhSecret),
    public: { mlkemPublic, x25519Public, slhPublic },
  }
}

export function encodePublic(identity: PublicIdentity): Uint8Array {
  assertPublic(identity)
  const out = new Uint8Array(PUB_LEN)
  let offset = 0
  out.set(PUB_MAGIC, offset)
  offset += PUB_MAGIC.length
  out[offset] = PROTOCOL_VERSION
  offset += 1
  out.set(identity.mlkemPublic, offset)
  offset += EK
  out.set(identity.x25519Public, offset)
  offset += X25519_LEN
  out.set(identity.slhPublic, offset)
  return out
}

export function decodePublic(bytes: Uint8Array): PublicIdentity {
  if (bytes.length !== PUB_LEN || !equalBytes(bytes.subarray(0, 4), PUB_MAGIC) || bytes[4] !== PROTOCOL_VERSION) {
    throw new ProtocolError('format', 'That is not a ShorProof public identity.')
  }
  let offset = 5
  const mlkemPublic = copyBytes(bytes.subarray(offset, offset + EK))
  offset += EK
  const x25519Public = copyBytes(bytes.subarray(offset, offset + X25519_LEN))
  offset += X25519_LEN
  const slhPublic = copyBytes(bytes.subarray(offset, offset + VK))
  return { mlkemPublic, x25519Public, slhPublic }
}

export function publicLink(identity: PublicIdentity, origin: string): string {
  const base = origin.endsWith('/') ? origin.slice(0, -1) : origin
  return `${base}/#id.${bytesToBase64Url(encodePublic(identity))}`
}

export function messageLink(envelope: Uint8Array, origin: string): string {
  const base = origin.endsWith('/') ? origin.slice(0, -1) : origin
  return `${base}/#m.${bytesToBase64Url(envelope)}`
}

export function parsePublicInput(input: string): PublicIdentity {
  const token = tokenFrom(input, 'id')
  try {
    return decodePublic(base64UrlToBytes(token))
  } catch (error) {
    if (error instanceof ProtocolError) throw error
    throw new ProtocolError('input', 'Could not read that public identity.')
  }
}

export function parseMessageInput(input: string): Uint8Array {
  const token = tokenFrom(input, 'message')
  let bytes: Uint8Array
  try {
    bytes = base64UrlToBytes(token)
  } catch {
    throw new ProtocolError('input', 'Could not read that sealed message.')
  }
  if (bytes.length < 4 || equalBytes(bytes.subarray(0, 4), PUB_MAGIC)) {
    throw new ProtocolError('input', 'That looks like a public identity, not a sealed message.')
  }
  return bytes
}

export function seal(plaintext: string, sender: SecretIdentity, recipient: PublicIdentity): Uint8Array {
  if (typeof plaintext !== 'string' || plaintext.length === 0) {
    throw new ProtocolError('input', 'Write a message before sealing it.')
  }
  const message = utf8ToBytes(plaintext)
  if (message.length > MAX_PLAINTEXT) {
    throw new ProtocolError('size', `Messages are limited to ${MAX_PLAINTEXT} bytes.`)
  }
  assertPublic(recipient)

  const recipientFingerprint = sha256(encodePublic(recipient))
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(recipient.mlkemPublic)
  if (cipherText.length !== KEM_CT || sharedSecret.length !== SS) {
    wipe(sharedSecret)
    throw new ProtocolError('format', 'ML-KEM-768 returned an unexpected length.')
  }

  const ephemeral = x25519.keygen()
  let xSecret: Uint8Array
  try {
    xSecret = x25519.getSharedSecret(ephemeral.secretKey, recipient.x25519Public)
  } catch {
    wipe(sharedSecret)
    wipe(ephemeral.secretKey)
    throw new ProtocolError('input', 'The recipient X25519 key was rejected.')
  }
  if (xSecret.length !== SS) {
    wipe(sharedSecret)
    wipe(xSecret)
    wipe(ephemeral.secretKey)
    throw new ProtocolError('format', 'X25519 returned an unexpected length.')
  }

  const nonce = randomBytes(NONCE)
  const ikm = concatBytes(sharedSecret, xSecret)
  wipe(sharedSecret)
  wipe(xSecret)
  wipe(ephemeral.secretKey)

  const salt = sha256(concatBytes(SALT_LABEL, recipientFingerprint, cipherText, ephemeral.publicKey))
  const key = hkdf(sha256, ikm, salt, HKDF_INFO, 32)
  wipe(ikm)

  const aad = concatBytes(
    AAD_LABEL,
    Uint8Array.of(PROTOCOL_VERSION),
    sender.public.slhPublic,
    recipientFingerprint,
    cipherText,
    ephemeral.publicKey,
    nonce,
  )
  const ciphertext = gcm(key, nonce, aad).encrypt(message)
  wipe(key)

  const transcript = transcriptBytes({
    sender: sender.public,
    recipientFingerprint,
    kemCiphertext: cipherText,
    ephemeralPublic: ephemeral.publicKey,
    nonce,
    ciphertext,
  })
  const signature = slh_dsa_sha2_128f.sign(transcript, sender.slhSecret, { context: CONTEXT })
  if (signature.length !== SIG) {
    throw new ProtocolError('format', 'SLH-DSA returned an unexpected signature length.')
  }

  return packEnvelope({
    sender: sender.public,
    recipientFingerprint,
    kemCiphertext: cipherText,
    ephemeralPublic: copyBytes(ephemeral.publicKey),
    nonce,
    signature,
    ciphertext,
  })
}

export function open(envelope: Uint8Array, recipient: SecretIdentity): OpenedMessage {
  const parts = unpackEnvelope(envelope)
  const mine = sha256(encodePublic(recipient.public))
  if (!equalBytes(parts.recipientFingerprint, mine)) {
    throw new ProtocolError(
      'recipient',
      'This message was sealed for a different identity. The fingerprint on it does not match the keys on this device.',
    )
  }

  const sharedSecret = ml_kem768.decapsulate(parts.kemCiphertext, recipient.mlkemSecret)
  let xSecret: Uint8Array
  try {
    xSecret = x25519.getSharedSecret(recipient.x25519Secret, parts.ephemeralPublic)
  } catch {
    wipe(sharedSecret)
    throw new ProtocolError('integrity', 'Could not open this message. The X25519 half of the seal was rejected.')
  }
  const ikm = concatBytes(sharedSecret, xSecret)
  wipe(sharedSecret)
  wipe(xSecret)
  const salt = sha256(
    concatBytes(SALT_LABEL, parts.recipientFingerprint, parts.kemCiphertext, parts.ephemeralPublic),
  )
  const key = hkdf(sha256, ikm, salt, HKDF_INFO, 32)
  wipe(ikm)
  const aad = concatBytes(
    AAD_LABEL,
    Uint8Array.of(PROTOCOL_VERSION),
    parts.sender.slhPublic,
    parts.recipientFingerprint,
    parts.kemCiphertext,
    parts.ephemeralPublic,
    parts.nonce,
  )

  let plaintext: Uint8Array
  try {
    plaintext = gcm(key, parts.nonce, aad).decrypt(parts.ciphertext)
  } catch {
    throw new ProtocolError(
      'integrity',
      'Could not open this message. It was altered, or it was not sealed to this identity.',
    )
  } finally {
    wipe(key)
  }

  let text: string
  try {
    text = bytesToUtf8(plaintext)
  } catch {
    wipe(plaintext)
    throw new ProtocolError('integrity', 'The seal opened, but the message was not valid text.')
  }
  wipe(plaintext)

  return {
    plaintext: text,
    signatureValid: signatureChecks(parts),
    sender: parts.sender,
    recipientFingerprint: parts.recipientFingerprint,
  }
}

/** Anyone can check the signature. Opening the text still requires the recipient key. */
export function inspect(envelope: Uint8Array): EnvelopeInspection {
  const parts = unpackEnvelope(envelope)
  return {
    sender: parts.sender,
    recipientFingerprint: parts.recipientFingerprint,
    signatureValid: signatureChecks(parts),
    ciphertextBytes: parts.ciphertext.length,
    signatureBytes: SIG,
    totalBytes: envelope.length,
  }
}

/** Public transcript bytes covered by the SLH-DSA signature. No secret material. */
export function transcriptOf(envelope: Uint8Array): Uint8Array {
  return transcriptBytes(unpackEnvelope(envelope))
}

export const ENVELOPE_HEADER_BYTES = HEADER_LEN
export const PUBLIC_BUNDLE_BYTES = PUB_LEN
export const SIGNATURE_BYTES = SIG
export const KEM_CIPHERTEXT_BYTES = KEM_CT
export const MAX_PLAINTEXT_BYTES = MAX_PLAINTEXT

/** Byte offsets inside a version-1 envelope. Ciphertext runs from `ciphertext` to the end. */
export const OFFSETS = {
  version: 4,
  senderEk: 5,
  senderX: 5 + EK,
  senderVk: 5 + EK + X25519_LEN,
  recipientFp: 5 + EK + X25519_LEN + VK,
  kemCt: 5 + EK + X25519_LEN + VK + FP,
  ephemeral: 5 + EK + X25519_LEN + VK + FP + KEM_CT,
  nonce: 5 + EK + X25519_LEN + VK + FP + KEM_CT + X25519_LEN,
  signature: HEADER_LEN - SIG,
  ciphertext: HEADER_LEN,
} as const

type Parts = {
  sender: PublicIdentity
  recipientFingerprint: Uint8Array
  kemCiphertext: Uint8Array
  ephemeralPublic: Uint8Array
  nonce: Uint8Array
  signature: Uint8Array
  ciphertext: Uint8Array
}

function transcriptBytes(parts: Omit<Parts, 'signature'>): Uint8Array {
  return concatBytes(
    TRANSCRIPT_LABEL,
    Uint8Array.of(PROTOCOL_VERSION),
    parts.sender.mlkemPublic,
    parts.sender.x25519Public,
    parts.sender.slhPublic,
    parts.recipientFingerprint,
    parts.kemCiphertext,
    parts.ephemeralPublic,
    parts.nonce,
    parts.ciphertext,
  )
}

function signatureChecks(parts: Parts): boolean {
  if (parts.signature.length !== SIG) return false
  try {
    return slh_dsa_sha2_128f.verify(parts.signature, transcriptBytes(parts), parts.sender.slhPublic, {
      context: CONTEXT,
    })
  } catch {
    return false
  }
}

function packEnvelope(parts: Parts): Uint8Array {
  const out = new Uint8Array(HEADER_LEN + parts.ciphertext.length)
  let offset = 0
  const write = (bytes: Uint8Array) => {
    out.set(bytes, offset)
    offset += bytes.length
  }
  write(MSG_MAGIC)
  out[offset] = PROTOCOL_VERSION
  offset += 1
  write(parts.sender.mlkemPublic)
  write(parts.sender.x25519Public)
  write(parts.sender.slhPublic)
  write(parts.recipientFingerprint)
  write(parts.kemCiphertext)
  write(parts.ephemeralPublic)
  write(parts.nonce)
  write(parts.signature)
  write(parts.ciphertext)
  return out
}

function unpackEnvelope(envelope: Uint8Array): Parts {
  if (envelope.length > MAX_ENVELOPE) {
    throw new ProtocolError('size', 'That sealed message is larger than ShorProof will open.')
  }
  if (envelope.length < HEADER_LEN + 16 || !equalBytes(envelope.subarray(0, 4), MSG_MAGIC)) {
    throw new ProtocolError('format', 'That is not a ShorProof sealed message.')
  }
  if (envelope[4] !== PROTOCOL_VERSION) {
    throw new ProtocolError('format', 'This sealed message uses a ShorProof version this app does not open.')
  }
  let offset = 5
  const take = (length: number) => {
    const slice = copyBytes(envelope.subarray(offset, offset + length))
    offset += length
    return slice
  }
  const sender = {
    mlkemPublic: take(EK),
    x25519Public: take(X25519_LEN),
    slhPublic: take(VK),
  }
  const recipientFingerprint = take(FP)
  const kemCiphertext = take(KEM_CT)
  const ephemeralPublic = take(X25519_LEN)
  const nonce = take(NONCE)
  const signature = take(SIG)
  const ciphertext = copyBytes(envelope.subarray(offset))
  return { sender, recipientFingerprint, kemCiphertext, ephemeralPublic, nonce, signature, ciphertext }
}

function assertPublic(identity: PublicIdentity): void {
  if (
    identity.mlkemPublic.length !== EK ||
    identity.x25519Public.length !== X25519_LEN ||
    identity.slhPublic.length !== VK
  ) {
    throw new ProtocolError('format', 'A public identity had an unexpected length.')
  }
}

function tokenFrom(input: string, expected: 'id' | 'message'): string {
  const trimmed = input.trim()
  if (!trimmed) {
    throw new ProtocolError('input', expected === 'id' ? 'Paste a public identity link.' : 'Paste a sealed message link.')
  }
  const idAt = markerIndex(trimmed, 'id')
  const messageAt = markerIndex(trimmed, 'm')
  if (expected === 'id' && messageAt !== -1 && (idAt === -1 || messageAt < idAt)) {
    throw new ProtocolError('input', 'That looks like a sealed message, not a public identity.')
  }
  if (expected === 'message' && idAt !== -1 && (messageAt === -1 || idAt < messageAt)) {
    throw new ProtocolError('input', 'That looks like a public identity, not a sealed message.')
  }
  const marker = expected === 'id' ? 'id.' : 'm.'
  const at = expected === 'id' ? idAt : messageAt
  if (at !== -1) return trimmed.slice(at + marker.length).trim()
  return trimmed
}

function markerIndex(value: string, kind: 'id' | 'm'): number {
  const hash = value.indexOf(`#${kind}.`)
  if (hash !== -1) return hash + 1
  if (value.startsWith(`${kind}.`)) return 0
  return -1
}
