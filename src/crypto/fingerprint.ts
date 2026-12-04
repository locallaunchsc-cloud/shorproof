import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { bytesToBase64Url } from './bytes.ts'
import { encodePublic, type PublicIdentity } from './protocol.ts'

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** Fixed palette. Indexed by hash bytes so the same key always draws the same face. */
const EMOJIS = [
  '🦊', '🐙', '🦉', '🐸', '🦄', '🐢', '🦋', '🐝',
  '🐧', '🐯', '🦅', '🐬', '🐺', '🐼', '🦁', '🐨',
  '🌵', '🌙', '⭐', '🔥', '🌊', '🍋', '🍇', '🍉',
  '🍄', '🌺', '🍀', '🌻', '🍁', '🌴', '🐚', '⚡️',
  '🎲', '🎯', '🔑', '📡', '🪐', '🚀', '🎧', '☕️',
  '📚', '🎻', '🧩', '🎨', '🧲', '🧪', '🧭', '🗺️',
  '🧊', '🫧', '🔮', '🪙', '🪩', '📎', '🪄', '🪞',
  '🌈', '❄️', '🌞', '🌚', '🎃', '🎄', '💎', '🧿',
] as const

export type VisualFingerprint = {
  /** Shareable check code, not a key. Example: SP-7K2M-9QHC-P4VX-3N8D */
  code: string
  emojis: readonly [string, string, string, string]
  /** Sixteen CSS colors for a 4×4 grid. */
  cells: readonly string[]
  /** Full SHA-256 of the canonical public bundle, for the people who want hex. */
  hex: string
}

export function fingerprintBytes(identity: PublicIdentity): Uint8Array {
  return sha256(encodePublic(identity))
}

export function visualFromDigest(digest: Uint8Array): VisualFingerprint {
  if (digest.length !== 32) {
    throw new Error('A ShorProof fingerprint is the 32-byte SHA-256 of the public bundle.')
  }
  const codeBody = crockford(digest.subarray(0, 10))
  const groups = [codeBody.slice(0, 4), codeBody.slice(4, 8), codeBody.slice(8, 12), codeBody.slice(12, 16)]
  const emojis = [
    EMOJIS[digest[16]! % EMOJIS.length]!,
    EMOJIS[digest[17]! % EMOJIS.length]!,
    EMOJIS[digest[18]! % EMOJIS.length]!,
    EMOJIS[digest[19]! % EMOJIS.length]!,
  ] as const
  const cells = Array.from({ length: 16 }, (_, index) => {
    const hueByte = digest[index]!
    const salt = digest[20 + (index % 12)]!
    const hue = Math.round((hueByte / 255) * 360)
    const sat = 58 + (salt % 24)
    const light = 46 + (hueByte % 12)
    return `hsl(${hue} ${sat}% ${light}%)`
  })
  return {
    code: `SP-${groups.join('-')}`,
    emojis,
    cells,
    hex: bytesToHex(digest),
  }
}

export function visualFingerprint(identity: PublicIdentity): VisualFingerprint {
  return visualFromDigest(fingerprintBytes(identity))
}

export function publicBundleText(identity: PublicIdentity): string {
  return bytesToBase64Url(encodePublic(identity))
}

function crockford(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      out += CROCKFORD[(value >> bits) & 31]
    }
  }
  if (bits > 0) out += CROCKFORD[(value << (5 - bits)) & 31]
  return out
}
