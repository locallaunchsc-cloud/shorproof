/**
 * 2-of-3 backup of a ShorProof identity.
 *
 * The identity is encrypted with a fresh 32-byte AES-256-GCM key. That key is
 * split with Shamir's secret sharing over GF(256) via the audited
 * `shamir-secret-sharing` package. Each share stores one Shamir share plus the
 * same ciphertext, so any two shares can rebuild the key and open the blob.
 * One share does not reveal the key.
 *
 * The library does not authenticate reconstruction. A checksum on the share
 * and the AES-GCM tag do. After decrypt, the fingerprint must match the one
 * written on the shares.
 */

import { gcm } from '@noble/ciphers/aes.js'
import { randomBytes } from '@noble/ciphers/utils.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'
import { equalBytes } from '@noble/post-quantum/utils.js'
import { combine, split } from 'shamir-secret-sharing'
import { concatBytes, copyBytes, wipe } from './bytes.ts'
import { fingerprintBytes, visualFromDigest } from './fingerprint.ts'
import { identityFromSecrets, ProtocolError, type SecretIdentity } from './protocol.ts'

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const TEXT_PREFIX = 'SPB1.'
const MAGIC = utf8ToBytes('SPB1')
const AAD = utf8ToBytes('ShorProof-share-v1')

const MLKEM = 2400
const X25519 = 32
const SLH = 64
const PLAIN_LEN = 1 + 8 + MLKEM + X25519 + SLH
const TAG_LEN = 16
const CT_LEN = PLAIN_LEN + TAG_LEN
const NONCE_LEN = 12
const KEY_LEN = 32
const SHAMIR_LEN = KEY_LEN + 1
const FP_LEN = 32
const CHECK_LEN = 8
const BODY_LEN = MAGIC.length + 1 + 1 + FP_LEN + SHAMIR_LEN + NONCE_LEN + CT_LEN
const TOTAL_LEN = BODY_LEN + CHECK_LEN
const MAX_COMPACT = 5000

export type ShareId = 1 | 2 | 3

export const SHARE_ROLES: readonly { id: ShareId; label: string; hint: string }[] = [
  {
    id: 1,
    label: '1 This device',
    hint: 'Keep this share on the device you use. By itself it is not the key.',
  },
  {
    id: 2,
    label: '2 Friend',
    hint: 'Give this share to someone you trust. One share reveals nothing about the key.',
  },
  {
    id: 3,
    label: '3 Paper',
    hint: 'Print this share and store the paper offline, away from the other two.',
  },
]

export type ShareParts = {
  id: ShareId
  fingerprint: Uint8Array
  shamir: Uint8Array
  nonce: Uint8Array
  ciphertext: Uint8Array
  checksum: string
}

export type BackupShare = {
  id: ShareId
  label: string
  hint: string
  fingerprintCode: string
  checksum: string
  /** Compact payload. This is what the QR code encodes. */
  text: string
}

export async function splitIdentity(identity: SecretIdentity): Promise<BackupShare[]> {
  const plain = packIdentity(identity)
  const key = randomBytes(KEY_LEN)
  const nonce = randomBytes(NONCE_LEN)
  const fingerprint = fingerprintBytes(identity.public)
  const fingerprintCode = visualFromDigest(fingerprint).code
  try {
    const ciphertext = gcm(key, nonce, AAD).encrypt(plain)
    if (ciphertext.length !== CT_LEN) {
      throw new ProtocolError('format', 'The backup ciphertext had an unexpected length.')
    }
    const shamirShares = await split(key, 3, 2)
    if (shamirShares.length !== 3) {
      throw new ProtocolError('format', 'The backup key did not split into 3 shares.')
    }
    return shamirShares.map((shamir, index) => {
      const id = shareId(index + 1)
      const role = roleFor(id)
      const encoded = encodeShare({ id, fingerprint, shamir, nonce, ciphertext })
      return {
        id,
        label: role.label,
        hint: role.hint,
        fingerprintCode,
        checksum: encoded.checksum,
        text: encoded.text,
      }
    })
  } finally {
    wipe(key)
    wipe(plain)
  }
}

export function encodeShare(parts: {
  id: ShareId
  fingerprint: Uint8Array
  shamir: Uint8Array
  nonce: Uint8Array
  ciphertext: Uint8Array
}): { text: string; checksum: string } {
  if (parts.fingerprint.length !== FP_LEN || parts.shamir.length !== SHAMIR_LEN) {
    throw new ProtocolError('format', 'This backup share is missing its key share or fingerprint.')
  }
  if (parts.nonce.length !== NONCE_LEN || parts.ciphertext.length !== CT_LEN) {
    throw new ProtocolError('format', 'This backup share is missing its encrypted identity.')
  }
  const body = new Uint8Array(BODY_LEN)
  body.set(MAGIC, 0)
  body[4] = 1
  body[5] = parts.id
  body.set(parts.fingerprint, 6)
  body.set(parts.shamir, 38)
  body.set(parts.nonce, 71)
  body.set(parts.ciphertext, 83)
  const checksumBytes = sha256(body).subarray(0, CHECK_LEN)
  const text = TEXT_PREFIX + bytesToBase32(concatBytes(body, checksumBytes))
  return { text, checksum: formatChecksum(checksumBytes) }
}

export function parseShare(text: string): ShareParts {
  const compact = text.replace(/\s+/g, '').toUpperCase()
  const marker = compact.indexOf(TEXT_PREFIX)
  if (marker < 0) {
    throw new ProtocolError('format', 'That is not a ShorProof backup share.')
  }
  const encoded = compact.slice(marker + TEXT_PREFIX.length)
  if (encoded.length === 0 || encoded.length > MAX_COMPACT || !/^[A-Z2-7]+$/.test(encoded)) {
    throw new ProtocolError('format', 'That backup share could not be read. Paste the whole share.')
  }
  const payload = base32ToBytes(encoded)
  if (payload.length !== TOTAL_LEN) {
    throw new ProtocolError('format', 'That backup share has the wrong length. It may have been copied incompletely.')
  }
  if (!equalBytes(payload.subarray(0, 4), MAGIC) || payload[4] !== 1) {
    throw new ProtocolError('integrity', 'This share failed its checksum. It was altered or copied wrong.')
  }
  const body = payload.subarray(0, BODY_LEN)
  const given = payload.subarray(BODY_LEN)
  const expected = sha256(body).subarray(0, CHECK_LEN)
  if (!equalBytes(given, expected)) {
    throw new ProtocolError('integrity', 'This share failed its checksum. It was altered or copied wrong.')
  }
  const id = payload[5]!
  if (!isShareId(id)) {
    throw new ProtocolError('format', 'That backup share has an unknown label.')
  }
  return {
    id,
    fingerprint: copyBytes(payload.subarray(6, 38)),
    shamir: copyBytes(payload.subarray(38, 71)),
    nonce: copyBytes(payload.subarray(71, 83)),
    ciphertext: copyBytes(payload.subarray(83, 83 + CT_LEN)),
    checksum: formatChecksum(expected),
  }
}

export function formatShareBlock(share: BackupShare): string {
  return [
    'ShorProof backup share',
    share.label,
    `Fingerprint: ${share.fingerprintCode}`,
    `Checksum: ${share.checksum}`,
    share.text,
  ].join('\n')
}

export function describeShare(text: string): { id: ShareId; label: string; checksum: string; fingerprintCode: string } {
  const parts = parseShare(text)
  const role = roleFor(parts.id)
  return {
    id: parts.id,
    label: role.label,
    checksum: parts.checksum,
    fingerprintCode: visualFromDigest(parts.fingerprint).code,
  }
}

export async function restoreIdentity(shareTexts: readonly string[]): Promise<SecretIdentity> {
  const texts = shareTexts.map((text) => text.trim()).filter((text) => text.length > 0)
  if (texts.length < 2) {
    throw new ProtocolError(
      'input',
      'Paste two different shares. Any single share reveals nothing about the key.',
    )
  }
  const parts = texts.map((text) => parseShare(text))
  const ids = new Set(parts.map((part) => part.id))
  if (ids.size !== parts.length) {
    throw new ProtocolError('input', 'Paste two different shares. The same share twice cannot restore the key.')
  }
  const first = parts[0]!
  for (const part of parts.slice(1)) {
    if (!equalBytes(part.fingerprint, first.fingerprint) || !equalBytes(part.nonce, first.nonce) || !equalBytes(part.ciphertext, first.ciphertext)) {
      throw new ProtocolError('integrity', 'These shares are not from the same backup.')
    }
  }
  let key: Uint8Array
  try {
    key = await combine(parts.map((part) => part.shamir))
  } catch {
    throw new ProtocolError('integrity', 'These shares do not rebuild the backup key.')
  }
  let plain: Uint8Array | null = null
  try {
    if (key.length !== KEY_LEN) {
      throw new ProtocolError('integrity', 'These shares rebuilt a key of the wrong length.')
    }
    try {
      plain = gcm(key, first.nonce, AAD).decrypt(first.ciphertext)
    } catch {
      throw new ProtocolError(
        'integrity',
        'These shares do not open the backup. A share may be damaged, or they are not a pair.',
      )
    }
    const identity = unpackIdentity(plain)
    if (!equalBytes(fingerprintBytes(identity.public), first.fingerprint)) {
      throw new ProtocolError(
        'integrity',
        'The restored identity does not match the fingerprint on these shares.',
      )
    }
    return identity
  } finally {
    wipe(key)
    if (plain) wipe(plain)
  }
}

function packIdentity(identity: SecretIdentity): Uint8Array {
  if (identity.mlkemSecret.length !== MLKEM || identity.x25519Secret.length !== X25519 || identity.slhSecret.length !== SLH) {
    throw new ProtocolError('input', 'This identity cannot be split because a secret key has the wrong length.')
  }
  const out = new Uint8Array(PLAIN_LEN)
  out[0] = 1
  const ms = Date.parse(identity.createdAt)
  new DataView(out.buffer).setBigUint64(1, BigInt(Number.isFinite(ms) ? ms : 0))
  out.set(identity.mlkemSecret, 9)
  out.set(identity.x25519Secret, 9 + MLKEM)
  out.set(identity.slhSecret, 9 + MLKEM + X25519)
  return out
}

function unpackIdentity(plain: Uint8Array): SecretIdentity {
  if (plain.length !== PLAIN_LEN || plain[0] !== 1) {
    throw new ProtocolError('integrity', 'The decrypted backup is not a ShorProof identity.')
  }
  const ms = new DataView(plain.buffer, plain.byteOffset, plain.byteLength).getBigUint64(1)
  return identityFromSecrets({
    createdAt: new Date(Number(ms)).toISOString(),
    mlkemSecret: plain.subarray(9, 9 + MLKEM),
    x25519Secret: plain.subarray(9 + MLKEM, 9 + MLKEM + X25519),
    slhSecret: plain.subarray(9 + MLKEM + X25519),
  })
}

function formatChecksum(bytes: Uint8Array): string {
  const hex = bytesToHex(bytes).toUpperCase()
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}`
}

function roleFor(id: ShareId): { id: ShareId; label: string; hint: string } {
  const role = SHARE_ROLES.find((item) => item.id === id)
  if (!role) throw new ProtocolError('format', 'That backup share has an unknown label.')
  return role
}

function shareId(value: number): ShareId {
  if (!isShareId(value)) throw new ProtocolError('format', 'That backup share has an unknown label.')
  return value
}

function isShareId(value: number): value is ShareId {
  return value === 1 || value === 2 || value === 3
}

function bytesToBase32(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      out += BASE32[(value >> bits) & 31]
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31]
  return out
}

function base32ToBytes(text: string): Uint8Array {
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const char of text) {
    const index = BASE32.indexOf(char)
    if (index < 0) throw new ProtocolError('format', 'That backup share is not valid base32.')
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out.push((value >> bits) & 255)
    }
  }
  return Uint8Array.from(out)
}
