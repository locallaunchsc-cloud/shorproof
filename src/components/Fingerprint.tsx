import { useMemo } from 'react'
import { FingerprintFace } from '@/components/FingerprintFace.tsx'
import { visualFingerprint } from '@/crypto/fingerprint.ts'
import type { PublicIdentity } from '@/crypto/protocol.ts'

export function Fingerprint({
  identity,
  size = 'md',
}: {
  identity: PublicIdentity
  size?: 'sm' | 'md'
}) {
  const face = useMemo(() => visualFingerprint(identity), [identity])
  return <FingerprintFace face={face} size={size} />
}

export { FingerprintFace } from '@/components/FingerprintFace.tsx'
