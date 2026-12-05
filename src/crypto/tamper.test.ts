import { utf8ToBytes } from '@noble/hashes/utils.js'
import { slh_dsa_sha2_128f } from '@noble/post-quantum/slh-dsa.js'
import { describe, expect, it } from 'vitest'
import {
  OFFSETS,
  ProtocolError,
  SIGNING_CONTEXT,
  generateIdentity,
  inspect,
  open,
  seal,
  transcriptOf,
} from './protocol.ts'

const alice = generateIdentity('2026-01-01T00:00:00.000Z')
const bob = generateIdentity('2026-01-02T00:00:00.000Z')
const carol = generateIdentity('2026-01-03T00:00:00.000Z')
const note = 'Meet at the old radio tower. <script>alert(1)</script>'
const envelope = seal(note, bob, alice.public)

function splice(bytes: Uint8Array, offset: number, value: Uint8Array): Uint8Array {
  const copy = new Uint8Array(bytes)
  copy.set(value, offset)
  return copy
}

function flip(bytes: Uint8Array, index: number): Uint8Array {
  const copy = new Uint8Array(bytes)
  copy[index] = (copy[index]! + 1) % 256
  return copy
}

describe('sealed note tampering', () => {
  it('round-trips markup as text between two identities', () => {
    const opened = open(envelope, alice)
    expect(opened.plaintext).toBe(note)
    expect(opened.signatureValid).toBe(true)
    expect(inspect(envelope).signatureValid).toBe(true)
  })

  it('binds the signature to the transcript and the ShorProof context', () => {
    const transcript = transcriptOf(envelope)
    const signature = envelope.subarray(OFFSETS.signature, OFFSETS.ciphertext)
    expect(
      slh_dsa_sha2_128f.verify(signature, transcript, bob.public.slhPublic, { context: SIGNING_CONTEXT }),
    ).toBe(true)
    expect(slh_dsa_sha2_128f.verify(signature, transcript, bob.public.slhPublic)).toBe(false)
    expect(
      slh_dsa_sha2_128f.verify(signature, transcript, bob.public.slhPublic, {
        context: utf8ToBytes('ShorProof-v0'),
      }),
    ).toBe(false)
    const altered = new Uint8Array(transcript)
    altered[altered.length - 1] = (altered[altered.length - 1]! + 1) % 256
    expect(
      slh_dsa_sha2_128f.verify(signature, altered, bob.public.slhPublic, { context: SIGNING_CONTEXT }),
    ).toBe(false)
  })

  it('rejects a flipped version byte', () => {
    expect(() => open(flip(envelope, OFFSETS.version), alice)).toThrow(ProtocolError)
  })

  it('fails the signature when a sender encapsulation or X25519 key is swapped', () => {
    for (const offset of [OFFSETS.senderEk, OFFSETS.senderX]) {
      const opened = open(flip(envelope, offset), alice)
      expect(opened.plaintext).toBe(note)
      expect(opened.signatureValid).toBe(false)
      expect(inspect(flip(envelope, offset)).signatureValid).toBe(false)
    }
  })

  it('refuses to open when the sender verification key is swapped', () => {
    const swapped = splice(envelope, OFFSETS.senderVk, carol.public.slhPublic)
    expect(() => open(swapped, alice)).toThrow(ProtocolError)
    expect(inspect(swapped).signatureValid).toBe(false)
  })

  it('does not accept a forged sender even when that person signs the altered transcript', () => {
    const swapped = splice(envelope, OFFSETS.senderVk, carol.public.slhPublic)
    const forged = slh_dsa_sha2_128f.sign(transcriptOf(swapped), carol.slhSecret, { context: SIGNING_CONTEXT })
    const evil = splice(swapped, OFFSETS.signature, forged)
    expect(inspect(evil).signatureValid).toBe(true)
    try {
      open(evil, alice)
      expect.unreachable('a re-signed sender key must not open the original seal')
    } catch (error) {
      expect((error as ProtocolError).code).toBe('integrity')
    }
  })

  it('rejects a random signature and a signature taken from another note', () => {
    const randomSig = new Uint8Array(envelope.subarray(OFFSETS.signature, OFFSETS.ciphertext))
    randomSig[0] = (randomSig[0]! + 9) % 256
    const random = splice(envelope, OFFSETS.signature, randomSig)
    expect(open(random, alice).signatureValid).toBe(false)

    const other = seal('a different note', bob, alice.public)
    const transplanted = splice(envelope, OFFSETS.signature, other.subarray(OFFSETS.signature, OFFSETS.ciphertext))
    expect(open(transplanted, alice).signatureValid).toBe(false)
    expect(inspect(transplanted).signatureValid).toBe(false)
  })

  it('covers the ML-KEM ciphertext, the X25519 ephemeral, the nonce, and the body', () => {
    for (const offset of [OFFSETS.kemCt, OFFSETS.ephemeral, OFFSETS.nonce, OFFSETS.ciphertext]) {
      const tampered = flip(envelope, offset)
      expect(inspect(tampered).signatureValid).toBe(false)
      try {
        open(tampered, alice)
        expect.unreachable(`byte ${offset} should not open`)
      } catch (error) {
        expect((error as ProtocolError).code).toBe('integrity')
      }
    }
  })

  it('binds the note to the recipient fingerprint', () => {
    const tampered = flip(envelope, OFFSETS.recipientFp)
    expect(inspect(tampered).signatureValid).toBe(false)
    try {
      open(tampered, alice)
      expect.unreachable('recipient binding should fail')
    } catch (error) {
      expect((error as ProtocolError).code).toBe('recipient')
    }
    expect(() => open(envelope, bob)).toThrow(ProtocolError)
  })

  it('rejects an all-zero X25519 key and a damaged ML-KEM key instead of dropping that half', () => {
    expect(() =>
      seal(note, bob, { ...alice.public, x25519Public: new Uint8Array(32) }),
    ).toThrow(ProtocolError)
    const damaged = new Uint8Array(alice.public.mlkemPublic)
    damaged[0] = (damaged[0]! + 1) % 256
    let sealed: Uint8Array | undefined
    try {
      sealed = seal(note, bob, { ...alice.public, mlkemPublic: damaged })
    } catch {
      sealed = undefined
    }
    if (sealed) {
      expect(() => open(sealed, alice)).toThrow(ProtocolError)
    }
  })

  it('opens the same link twice, which is the bearer-link behavior', () => {
    expect(open(envelope, alice).plaintext).toBe(open(envelope, alice).plaintext)
  })

  it('draws two identities from the CSPRNG and refuses to run without it', () => {
    const left = generateIdentity()
    const right = generateIdentity()
    expect(left.public.mlkemPublic).not.toEqual(right.public.mlkemPublic)
    expect(left.public.x25519Public).not.toEqual(right.public.x25519Public)
    expect(left.public.slhPublic).not.toEqual(right.public.slhPublic)

    const cryptoObj = globalThis.crypto
    const original = cryptoObj.getRandomValues.bind(cryptoObj)
    cryptoObj.getRandomValues = (() => {
      throw new Error('CSPRNG disabled')
    }) as typeof cryptoObj.getRandomValues
    try {
      expect(() => generateIdentity()).toThrow()
    } finally {
      cryptoObj.getRandomValues = original
    }
  })
})
