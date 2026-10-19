import { useCallback, useEffect, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth } from '../lib/firebase'
import { api, type Workspace, type LatestState, type CloudPrediction } from '../lib/api'

export function useFarmWorkspace() {
  const [authUser, setAuthUser] = useState<User | null | undefined>(undefined)
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [loadError, setLoadError] = useState('')
  const [selectedCow, setSelectedCow] = useState('')
  const refresh = useCallback(async () => {
    const uid = auth.currentUser?.uid
    const data = await api<Workspace>('/workspace')
    if (auth.currentUser?.uid !== uid) return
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
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible')
        refresh().catch(() => setLoadError('Could not refresh farm data.'))
    }, 300_000)
    return () => window.clearInterval(timer)
  }, [authUser, refresh])
  useEffect(() => {
    if (!authUser || !selectedCow) return
    const uid = authUser.uid
    let active = true
    const refreshLive = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const data = await api<{ latest: LatestState; prediction: CloudPrediction | null }>(
          `/cattle/${selectedCow}/live`,
        )
        if (!active || auth.currentUser?.uid !== uid) return
        setWorkspace((current) => {
          if (!current) return current
          const previous = current.predictionsByCow[selectedCow] ?? []
          const predictions = data.prediction
            ? [data.prediction, ...previous.filter((row) => row.id !== data.prediction!.id)].slice(
                0,
                12,
              )
            : previous
          return {
            ...current,
            latestByCow: { ...current.latestByCow, [selectedCow]: data.latest },
            predictionsByCow: { ...current.predictionsByCow, [selectedCow]: predictions },
          }
        })
      } catch {
        /* Full workspace refresh exposes connection failures. */
      }
    }
    void refreshLive()
    const timer = window.setInterval(refreshLive, 30_000)
    document.addEventListener('visibilitychange', refreshLive)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshLive)
    }
  }, [authUser, selectedCow])
  return { authUser, workspace, loadError, selectedCow, setSelectedCow, refresh }
}
