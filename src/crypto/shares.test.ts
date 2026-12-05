import { equalBytes } from '@noble/post-quantum/utils.js'
import QRCode from 'qrcode'
import { combine } from 'shamir-secret-sharing'
import { describe, expect, it } from 'vitest'
import { visualFingerprint } from './fingerprint.ts'
import { generateIdentity, ProtocolError } from './protocol.ts'
import {
  encodeShare,
  formatShareBlock,
  parseShare,
  restoreIdentity,
  splitIdentity,
  type ShareParts,
} from './shares.ts'

const identity = generateIdentity('2026-04-02T15:04:05.000Z')

function flipPayloadChar(text: string): string {
  // Past the magic and version, still inside the body, so the checksum is what fails.
  const index = text.indexOf('.') + 24
  const chars = text.split('')
  chars[index] = chars[index] === 'A' ? 'B' : 'A'
  return chars.join('')
}

describe('split backup', () => {
  it('restores the identity from every pair of shares', async () => {
    const shares = await splitIdentity(identity)
    expect(shares.map((share) => share.label)).toEqual(['1 This device', '2 Friend', '3 Paper'])
    const pairs = [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const
    for (const [left, right] of pairs) {
      const restored = await restoreIdentity([formatShareBlock(shares[left]!), formatShareBlock(shares[right]!)])
      expect(restored.createdAt).toBe(identity.createdAt)
      expect(equalBytes(restored.mlkemSecret, identity.mlkemSecret)).toBe(true)
      expect(equalBytes(restored.x25519Secret, identity.x25519Secret)).toBe(true)
      expect(equalBytes(restored.slhSecret, identity.slhSecret)).toBe(true)
      expect(visualFingerprint(restored.public).code).toBe(visualFingerprint(identity.public).code)
      expect(shares[left]!.fingerprintCode).toBe(visualFingerprint(identity.public).code)
    }
  })

  it('stores the same ciphertext on every share and a different key share', async () => {
    const shares = await splitIdentity(identity)
    const parsed = shares.map((share) => parseShare(share.text))
    expect(equalBytes(parsed[0]!.ciphertext, parsed[1]!.ciphertext)).toBe(true)
    expect(equalBytes(parsed[0]!.ciphertext, parsed[2]!.ciphertext)).toBe(true)
    expect(equalBytes(parsed[0]!.nonce, parsed[1]!.nonce)).toBe(true)
    expect(equalBytes(parsed[0]!.shamir, parsed[1]!.shamir)).toBe(false)
    expect(equalBytes(parsed[1]!.shamir, parsed[2]!.shamir)).toBe(false)
    expect(parsed[0]!.checksum).toBe(shares[0]!.checksum)
  })

  it('rejects a single share', async () => {
    const shares = await splitIdentity(identity)
    await expect(restoreIdentity([shares[0]!.text])).rejects.toThrow(/single share/i)
    await expect(restoreIdentity([shares[1]!.text, '   '])).rejects.toThrow(ProtocolError)
    const one = parseShare(shares[0]!.text)
    await expect(combine([one.shamir])).rejects.toThrow(/at least 2/)
  })

  it('rejects the same share pasted twice', async () => {
    const shares = await splitIdentity(identity)
    await expect(restoreIdentity([shares[0]!.text, shares[0]!.text])).rejects.toThrow(/two different shares/i)
  })

  it('detects a tampered share by checksum', async () => {
    const shares = await splitIdentity(identity)
    const tampered = flipPayloadChar(shares[0]!.text)
    await expect(restoreIdentity([tampered, shares[1]!.text])).rejects.toThrow(/checksum/i)
    try {
      await restoreIdentity([tampered, shares[1]!.text])
    } catch (error) {
      expect(error).toBeInstanceOf(ProtocolError)
      expect((error as ProtocolError).code).toBe('integrity')
    }
  })

  it('detects a share whose fingerprint was replaced', async () => {
    const shares = await splitIdentity(identity)
    const wrong = new Uint8Array(32).fill(9)
    const altered = shares.slice(0, 2).map((share) => {
      const parts: ShareParts = parseShare(share.text)
      return encodeShare({ ...parts, fingerprint: wrong }).text
    })
    await expect(restoreIdentity(altered)).rejects.toThrow(/fingerprint/i)
  })

  it('keeps each share inside one QR code', async () => {
    const shares = await splitIdentity(identity)
    for (const share of shares) {
      expect(share.text.startsWith('SPB1.')).toBe(true)
      expect(share.text.length).toBeLessThanOrEqual(4296)
      const qr = QRCode.create(share.text, { errorCorrectionLevel: 'L' })
      expect(qr.version).toBeLessThanOrEqual(40)
    }
  })
})
