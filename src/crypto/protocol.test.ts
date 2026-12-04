import { equalBytes } from '@noble/post-quantum/utils.js'
import { describe, expect, it } from 'vitest'
import publicChallenge from '../challenge/publicChallenge.json' with { type: 'json' }
import { exportIdentityJson, importIdentityJson } from './identityFile.ts'
import { visualFingerprint } from './fingerprint.ts'
import {
  generateIdentity,
  inspect,
  messageLink,
  OFFSETS,
  open,
  parseMessageInput,
  parsePublicInput,
  ProtocolError,
  publicLink,
  seal,
  SIGNATURE_BYTES,
} from './protocol.ts'

const origin = 'https://shorproof.example'

function flip(bytes: Uint8Array, index: number): Uint8Array {
  const copy = new Uint8Array(bytes)
  copy[index] = (copy[index]! + 1) % 256
  return copy
}

describe('ShorProof seal', () => {
  const alice = generateIdentity('2026-01-01T00:00:00.000Z')
  const bob = generateIdentity('2026-01-02T00:00:00.000Z')
  const plaintext = 'Meet at the old radio tower. The fingerprint is the introduction. 量子'
  const envelope = seal(plaintext, bob, alice.public)

  it('round-trips encrypt, decrypt, sign, and verify between two identities', () => {
    const opened = open(envelope, alice)
    expect(opened.plaintext).toBe(plaintext)
    expect(opened.signatureValid).toBe(true)
    expect(equalBytes(opened.sender.slhPublic, bob.public.slhPublic)).toBe(true)
    expect(visualFingerprint(opened.sender).code).toBe(visualFingerprint(bob.public).code)

    const looked = inspect(envelope)
    expect(looked.signatureValid).toBe(true)
    expect(looked.signatureBytes).toBe(SIGNATURE_BYTES)
    expect(looked.totalBytes).toBe(envelope.length)
  })

  it('seals the same text twice into different ciphertext', () => {
    const again = seal(plaintext, bob, alice.public)
    expect(equalBytes(envelope, again)).toBe(false)
    expect(open(again, alice).plaintext).toBe(plaintext)
  })

  it('refuses the wrong recipient before showing plaintext', () => {
    expect(() => open(envelope, bob)).toThrow(ProtocolError)
    try {
      open(envelope, bob)
    } catch (error) {
      expect(error).toBeInstanceOf(ProtocolError)
      expect((error as ProtocolError).code).toBe('recipient')
    }
  })

  it('detects a tampered ciphertext and refuses to open it', () => {
    const tampered = flip(envelope, envelope.length - 1)
    expect(() => open(tampered, alice)).toThrow(ProtocolError)
    try {
      open(tampered, alice)
    } catch (error) {
      expect((error as ProtocolError).code).toBe('integrity')
    }
  })

  it('detects a tampered ML-KEM ciphertext', () => {
    const tampered = flip(envelope, OFFSETS.kemCt)
    try {
      open(tampered, alice)
      expect.unreachable('tampered KEM ciphertext should not open')
    } catch (error) {
      expect((error as ProtocolError).code).toBe('integrity')
    }
  })

  it('detects a tampered signature and still shows the plaintext with a failed check', () => {
    const tampered = flip(envelope, OFFSETS.signature)
    const opened = open(tampered, alice)
    expect(opened.plaintext).toBe(plaintext)
    expect(opened.signatureValid).toBe(false)
    expect(inspect(tampered).signatureValid).toBe(false)
  })

  it('rejects an empty message and a message past the size cap', () => {
    expect(() => seal('', bob, alice.public)).toThrow(ProtocolError)
    expect(() => seal('x'.repeat(8001), bob, alice.public)).toThrow(ProtocolError)
  })

  it('round-trips a public link and a ciphertext link', () => {
    const link = publicLink(alice.public, origin)
    expect(link.startsWith(`${origin}/#id.`)).toBe(true)
    const parsed = parsePublicInput(link)
    expect(equalBytes(parsed.mlkemPublic, alice.public.mlkemPublic)).toBe(true)
    expect(equalBytes(parsed.x25519Public, alice.public.x25519Public)).toBe(true)
    expect(equalBytes(parsed.slhPublic, alice.public.slhPublic)).toBe(true)

    const sealedLink = messageLink(envelope, origin)
    const fromLink = open(parseMessageInput(sealedLink), alice)
    expect(fromLink.plaintext).toBe(plaintext)

    expect(() => parsePublicInput(sealedLink)).toThrow(/sealed message/)
    expect(() => parseMessageInput(link)).toThrow(/public identity/)
  })

  it('exports and imports an identity file, then opens a message', () => {
    const file = exportIdentityJson(alice)
    expect(file).toContain('SECRET')
    const restored = importIdentityJson(file)
    expect(restored.createdAt).toBe(alice.createdAt)
    expect(visualFingerprint(restored.public).code).toBe(visualFingerprint(alice.public).code)
    expect(open(envelope, restored).signatureValid).toBe(true)

    const damaged = JSON.parse(file) as { code: string }
    damaged.code = 'SP-0000-0000-0000-0000'
    expect(() => importIdentityJson(JSON.stringify(damaged))).toThrow(/fingerprint/)
  })

  it('keeps a stable visual fingerprint for the same public key', () => {
    const again = visualFingerprint(alice.public)
    const first = visualFingerprint(alice.public)
    expect(again.code).toBe(first.code)
    expect(again.emojis).toEqual(first.emojis)
    expect(again.cells).toEqual(first.cells)
    expect(again.code).toMatch(/^SP-[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/)
    expect(again.hex).toHaveLength(64)
  })
})

describe('published challenge', () => {
  it('has a valid signature and does not carry a private key', () => {
    const serialized = JSON.stringify(publicChallenge)
    expect(serialized).not.toMatch(/secret/i)
    expect(serialized).not.toContain('Claim code')
    expect('plaintext' in publicChallenge).toBe(false)
    const looked = inspect(parseMessageInput(publicChallenge.envelope))
    expect(looked.signatureValid).toBe(true)
    expect(visualFingerprint(looked.sender).code).toBe(publicChallenge.senderCode)
    const recipient = parsePublicInput(publicChallenge.recipient.publicBundle)
    expect(visualFingerprint(recipient).code).toBe(publicChallenge.recipient.code)
  })
})
