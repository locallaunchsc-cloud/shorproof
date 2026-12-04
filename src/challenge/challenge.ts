import raw from './publicChallenge.json' with { type: 'json' }

export type PublicChallenge = {
  v: 1
  createdAt: string
  algorithms: {
    kem: string
    classical: string
    kdf: string
    aead: string
    signature: string
  }
  recipient: {
    code: string
    hex: string
    publicBundle: string
  }
  senderCode: string
  senderHex: string
  envelope: string
  bytes: {
    envelope: number
    signature: number
    kemCiphertext: number
  }
}

export const publicChallenge = raw as PublicChallenge
