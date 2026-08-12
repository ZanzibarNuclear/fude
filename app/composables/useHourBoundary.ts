/**
 * Reactive key that advances at the top of each local hour while the
 * document is visible. Used so SRS stats (due counts, hourly forecast)
 * recompute when reviews unlock at hour boundaries.
 */
export function useHourBoundary() {
  const hourKey = ref(hourBucket(new Date()))

  let timer: ReturnType<typeof setTimeout> | null = null

  function hourBucket(d: Date): string {
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`
  }

  function msUntilNextHour(from = new Date()): number {
    const next = new Date(from)
    next.setMinutes(0, 0, 0)
    next.setHours(next.getHours() + 1)
    // Small buffer so we land just after the hour wall-clock tick.
    return Math.max(0, next.getTime() - from.getTime()) + 50
  }

  function clearTimer() {
    if (timer != null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function tick() {
    hourKey.value = hourBucket(new Date())
  }

  function schedule() {
    clearTimer()
    if (import.meta.server) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return
    }
    timer = setTimeout(() => {
      tick()
      schedule()
    }, msUntilNextHour())
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') {
      // Catch up if one or more hours passed while the tab was hidden.
      const next = hourBucket(new Date())
      if (next !== hourKey.value) tick()
      schedule()
    } else {
      clearTimer()
    }
  }

  onMounted(() => {
    tick()
    schedule()
    document.addEventListener('visibilitychange', onVisibility)
  })

  onUnmounted(() => {
    clearTimer()
    document.removeEventListener('visibilitychange', onVisibility)
  })

  return { hourKey }
}
