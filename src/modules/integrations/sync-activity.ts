import { useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useEffect, useRef, useState } from 'react'
import { DEMO_MODE } from '@/lib/build-mode'
import { loadActiveSyncRuns } from './server/sync-activity.server'

export const getActiveSyncRuns = createServerFn({ method: 'GET' }).handler(async () =>
  (await loadActiveSyncRuns()).map((run) => ({
    ...run,
    startedAt: run.startedAt.toISOString(),
  })),
)

type ActiveRun = Awaited<ReturnType<typeof getActiveSyncRuns>>[number]

const STARTED_EVENT = 'divetracx:sync-started'

/** Lets the banner look again right away instead of at its next poll. */
export function announceSyncStarted() {
  window.dispatchEvent(new Event(STARTED_EVENT))
}

/** Polls for running syncs; reloads route data once the last one ends. */
export function useActiveSyncRuns() {
  const router = useRouter()
  const [runs, setRuns] = useState<ActiveRun[]>([])
  const wasActive = useRef(false)

  useEffect(() => {
    if (DEMO_MODE) return
    let timer: number | undefined
    let stopped = false
    const check = async () => {
      window.clearTimeout(timer)
      const latest = await getActiveSyncRuns().catch(() => [])
      if (stopped) return
      setRuns(latest)
      if (wasActive.current && latest.length === 0) void router.invalidate()
      wasActive.current = latest.length > 0
      timer = window.setTimeout(check, latest.length > 0 ? 3_000 : 30_000)
    }
    const startedSoon = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(check, 1_000)
    }
    void check()
    window.addEventListener(STARTED_EVENT, startedSoon)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      window.removeEventListener(STARTED_EVENT, startedSoon)
    }
  }, [router])

  return runs
}
