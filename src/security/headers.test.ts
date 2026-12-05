import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEV_FS_DENY, VERCEL_CSP, headersFor } from './headers.ts'

describe('security headers', () => {
  it('publishes the production policy from vercel.json', () => {
    const vercel = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as {
      headers: { source: string; headers: { key: string; value: string }[] }[]
    }
    const published = vercel.headers[0]?.headers ?? []
    expect(vercel.headers[0]?.source).toBe('/(.*)')
    expect(published).toEqual(headersFor(VERCEL_CSP))
    const csp = published.find((header) => header.key === 'Content-Security-Policy')?.value ?? ''
    expect(csp).toContain("script-src 'self'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toContain('unsafe-eval')
    expect(csp).toContain('upgrade-insecure-requests')
  })

  it('keeps the challenge private key out of the dev server file list', () => {
    const vite = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8')
    expect(vite).toContain('DEV_FS_DENY')
    expect(DEV_FS_DENY).toContain('**/challenge-secret.json')
    expect(DEV_FS_DENY).toContain('**/*.secret.json')
    expect(DEV_FS_DENY).toContain('.env')
  })
})

describe('challenge secret leakage', () => {
  it('does not copy the claim code or private key into source, the site, or a production build', () => {
    const secretPath = new URL('../../challenge-secret.json', import.meta.url)
    if (!existsSync(secretPath)) return
    const secret = JSON.parse(readFileSync(secretPath, 'utf8')) as { claimCode?: string; plaintext?: string }
    const needles = [secret.claimCode, secret.plaintext].filter((value): value is string => Boolean(value))
    expect(needles.length).toBeGreaterThan(0)
    const roots = ['src', 'public', 'docs', 'dist'].map((dir) => new URL(`../../${dir}`, import.meta.url))
    const files = ['index.html', 'README.md', 'vercel.json'].map((name) => new URL(`../../${name}`, import.meta.url))
    for (const file of files) {
      if (!existsSync(file)) continue
      expect(containsAny(readFileSync(file, 'utf8'), needles), file.pathname).toBe(false)
    }
    for (const root of roots) {
      if (!existsSync(root)) continue
      for (const file of walk(root)) {
        if (file.endsWith('.png')) continue
        expect(containsAny(readFileSync(file), needles), file).toBe(false)
      }
    }
  })
})

function containsAny(bytes: Uint8Array | string, needles: string[]): boolean {
  const text = typeof bytes === 'string' ? bytes : new TextDecoder().decode(bytes)
  return needles.some((needle) => text.includes(needle))
}

function walk(dir: URL): string[] {
  const found: string[] = []
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue
    const path = join(dir.pathname, name)
    const info = statSync(path)
    if (info.isDirectory()) found.push(...walk(new URL(`${dir.href.replace(/\/?$/, '/')}${name}`)))
    else found.push(path)
  }
  return found
}
