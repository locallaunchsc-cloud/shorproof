export type SizeRow = {
  name: string
  bytes: number
  detail: string
  group: 'broken' | 'hybrid' | 'pq'
}

/** Published sizes. Bars on the landing page use these, on a log scale. */
export const SIZE_ROWS: readonly SizeRow[] = [
  { name: 'RSA-2048 ciphertext', bytes: 256, detail: 'Shor breaks it', group: 'broken' },
  { name: 'P-256 public key', bytes: 65, detail: 'Uncompressed. Shor breaks it', group: 'broken' },
  { name: 'Ed25519 signature', bytes: 64, detail: 'Shor breaks it', group: 'broken' },
  { name: 'X25519 public key', bytes: 32, detail: 'Hybrid half. Not post-quantum', group: 'hybrid' },
  { name: 'ML-KEM-768 public key', bytes: 1184, detail: 'FIPS 203 encapsulation key', group: 'pq' },
  { name: 'ML-KEM-768 ciphertext', bytes: 1088, detail: 'FIPS 203', group: 'pq' },
  { name: 'SLH-DSA public key', bytes: 32, detail: 'SHA2-128f. FIPS 205', group: 'pq' },
  { name: 'SLH-DSA signature', bytes: 17088, detail: 'SHA2-128f. The bulky part', group: 'pq' },
]

export const LOG_MAX = Math.log10(17088)
