import { exportIdentityJson, importIdentityJson } from '../crypto/identityFile.ts'
import type { SecretIdentity } from '../crypto/protocol.ts'

const STORAGE_KEY = 'shorproof.identity.v1'
const EVENT = 'shorproof-identity-change'

export type LoadedIdentity = {
  identity: SecretIdentity | null
  error: string | null
}

export function loadIdentity(): LoadedIdentity {
  const store = browserStorage()
  if (!store) return { identity: null, error: null }
  const raw = store.getItem(STORAGE_KEY)
  if (!raw) return { identity: null, error: null }
  try {
    return { identity: importIdentityJson(raw), error: null }
  } catch (error) {
    store.removeItem(STORAGE_KEY)
    const message = error instanceof Error ? error.message : 'Stored identity could not be read.'
    return { identity: null, error: message }
  }
}

export function saveIdentity(identity: SecretIdentity): void {
  const store = browserStorage()
  if (!store) throw new Error('This browser will not keep an identity in local storage.')
  store.setItem(STORAGE_KEY, exportIdentityJson(identity))
  publish()
}

export function clearIdentity(): void {
  browserStorage()?.removeItem(STORAGE_KEY)
  publish()
}

export function subscribeIdentity(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener()
  }
  const onLocal = () => listener()
  window.addEventListener('storage', onStorage)
  window.addEventListener(EVENT, onLocal)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(EVENT, onLocal)
  }
}

function publish(): void {
  window.dispatchEvent(new Event(EVENT))
}

function browserStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}
