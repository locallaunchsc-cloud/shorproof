export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

export function downloadText(filename: string, contents: string, type = 'application/json'): void {
  const blob = new Blob([contents], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

const TWEET_HOOK =
  'Sealed a message with ShorProof. ML-KEM-768, X25519, and SLH-DSA — built on the new NIST post-quantum standards, designed to resist quantum attacks.'

export function tweetIntent(link: string): { href: string; linkFits: boolean } {
  const withLink = `${TWEET_HOOK}\n\n${link}`
  if (encodeURIComponent(withLink).length < 3200) {
    return { href: `https://x.com/intent/tweet?text=${encodeURIComponent(withLink)}`, linkFits: true }
  }
  const prompt = `${TWEET_HOOK}\n\nThe link is long because the signature is. Paste it here:`
  return { href: `https://x.com/intent/tweet?text=${encodeURIComponent(prompt)}`, linkFits: false }
}
