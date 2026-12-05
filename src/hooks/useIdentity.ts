import { useCallback, useEffect, useState } from 'react'
import type { SecretIdentity } from '@/crypto/protocol.ts'
import { clearIdentity, loadIdentity, saveIdentity, subscribeIdentity } from '@/storage/identityStore.ts'

export function useIdentity() {
  const [state, setState] = useState(loadIdentity)

  useEffect(() => subscribeIdentity(() => setState(loadIdentity())), [])

  const save = useCallback((identity: SecretIdentity) => {
    saveIdentity(identity)
    setState({ identity, error: null })
  }, [])

  const remove = useCallback(() => {
    clearIdentity()
    setState({ identity: null, error: null })
  }, [])

  return { identity: state.identity, error: state.error, save, remove }
}
