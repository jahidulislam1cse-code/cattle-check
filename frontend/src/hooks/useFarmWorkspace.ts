import { useCallback, useEffect, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth } from '../lib/firebase'
import { api, type Workspace } from '../lib/api'

export function useFarmWorkspace() {
  const [authUser, setAuthUser] = useState<User | null | undefined>(undefined)
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [loadError, setLoadError] = useState('')
  const [selectedCow, setSelectedCow] = useState('')
  const refresh = useCallback(async () => {
    const data = await api<Workspace>('/workspace')
    setWorkspace(data)
    setSelectedCow((current) =>
      data.cattle.some((cow) => cow.id === current) ? current : (data.cattle[0]?.id ?? ''),
    )
    setLoadError('')
  }, [])
  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => {
        setAuthUser(user)
        if (!user) {
          setWorkspace(null)
          setSelectedCow('')
        }
      }),
    [],
  )
  useEffect(() => {
    if (!authUser) return
    refresh().catch(() =>
      setLoadError('Could not load your farm workspace. Check your membership and API connection.'),
    )
    const timer = window.setInterval(
      () => refresh().catch(() => setLoadError('Could not refresh farm data.')),
      120_000,
    )
    return () => window.clearInterval(timer)
  }, [authUser, refresh])
  return { authUser, workspace, loadError, selectedCow, setSelectedCow, refresh }
}
