import { base64UrlToBytes, bytesToBase64Url } from './bytes.ts'
import { visualFingerprint } from './fingerprint.ts'
import { identityFromSecrets, ProtocolError, type SecretIdentity } from './protocol.ts'

export const IDENTITY_WARNING =
  'SECRET. Anyone with this file can read messages sealed to you and can sign as you. It has no password. Do not email it, paste it in chat, or commit it.'

type IdentityFile = {
  shorproof: 'identity'
  version: 1
  warning: string
  createdAt: string
  code: string
  mlkemSecretKey: string
  x25519SecretKey: string
  slhDsaSecretKey: string
}

export function exportIdentityJson(identity: SecretIdentity): string {
  const file: IdentityFile = {
    shorproof: 'identity',
    version: 1,
    warning: IDENTITY_WARNING,
    createdAt: identity.createdAt,
    code: visualFingerprint(identity.public).code,
    mlkemSecretKey: bytesToBase64Url(identity.mlkemSecret),
    x25519SecretKey: bytesToBase64Url(identity.x25519Secret),
    slhDsaSecretKey: bytesToBase64Url(identity.slhSecret),
  }
  return JSON.stringify(file, null, 2)
}

export function importIdentityJson(json: string): SecretIdentity {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new ProtocolError('input', 'That is not a ShorProof identity file.')
  }
  if (!isRecord(parsed) || parsed.shorproof !== 'identity' || parsed.version !== 1) {
    throw new ProtocolError('input', 'That is not a ShorProof identity file.')
  }
  if (
    typeof parsed.mlkemSecretKey !== 'string' ||
    typeof parsed.x25519SecretKey !== 'string' ||
    typeof parsed.slhDsaSecretKey !== 'string'
  ) {
    throw new ProtocolError('input', 'This identity file is missing its secret keys.')
  }
  let identity: SecretIdentity
  try {
    identity = identityFromSecrets({
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : undefined,
      mlkemSecret: base64UrlToBytes(parsed.mlkemSecretKey),
      x25519Secret: base64UrlToBytes(parsed.x25519SecretKey),
      slhSecret: base64UrlToBytes(parsed.slhDsaSecretKey),
    })
  } catch (error) {
    if (error instanceof ProtocolError) throw error
    throw new ProtocolError('input', 'This identity file could not be read.')
  }
  if (typeof parsed.code === 'string' && parsed.code !== visualFingerprint(identity.public).code) {
    throw new ProtocolError('input', 'This identity file failed its fingerprint check. It may be damaged.')
  }
  return identity
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
