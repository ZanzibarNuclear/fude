/** WK-like intervals in hours for the stage you *arrive at* after a good answer. */
export const STAGE_INTERVAL_HOURS: Record<number, number> = {
  1: 4,
  2: 8,
  3: 24,
  4: 48,
  5: 168, // 1 week
  6: 336, // 2 weeks
  7: 720, // ~1 month
  8: 2880, // ~4 months
  9: 0, // burned
}

export const MAX_STAGE = 9
export const MIN_REVIEW_STAGE = 1

export type Grade = 'again' | 'hard' | 'good'

export function stageName(stage: number): string {
  if (stage <= 0) return 'Lesson'
  if (stage <= 4) return `Apprentice ${stage}`
  if (stage === 5) return 'Guru 1'
  if (stage === 6) return 'Guru 2'
  if (stage === 7) return 'Master'
  if (stage === 8) return 'Enlightened'
  if (stage >= 9) return 'Burned'
  return `Stage ${stage}`
}

export function nextAvailableAt(stage: number, from = new Date()): Date {
  const hours = STAGE_INTERVAL_HOURS[stage] ?? 4
  if (stage >= MAX_STAGE || hours <= 0) {
    return new Date(from.getTime() + 1000 * 60 * 60 * 24 * 365 * 100)
  }
  // Align roughly to the next hour like WK
  const ms = from.getTime() + hours * 60 * 60 * 1000
  const d = new Date(ms)
  d.setMinutes(0, 0, 0)
  if (d.getTime() <= from.getTime()) {
    d.setHours(d.getHours() + 1)
  }
  return d
}

export function applyGrade(
  currentStage: number,
  grade: Grade,
): { stage: number; availableAt: Date } {
  let stage = currentStage
  if (stage < MIN_REVIEW_STAGE) stage = MIN_REVIEW_STAGE

  if (grade === 'good') {
    stage = Math.min(MAX_STAGE, stage + 1)
    return { stage, availableAt: nextAvailableAt(stage) }
  }

  if (grade === 'hard') {
    // Stay put; half interval (min 4h)
    const half = Math.max(4, (STAGE_INTERVAL_HOURS[stage] ?? 8) / 2)
    const availableAt = new Date(Date.now() + half * 60 * 60 * 1000)
    availableAt.setMinutes(0, 0, 0)
    return { stage, availableAt }
  }

  // again
  stage = Math.max(MIN_REVIEW_STAGE, stage - 1)
  return { stage, availableAt: nextAvailableAt(stage) }
}
