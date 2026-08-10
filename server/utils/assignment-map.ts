import type { assignments } from '../db/schema'

type AssignmentRow = typeof assignments.$inferSelect

/** Client-facing assignment shape (no userId). */
export function mapAssignment(r: AssignmentRow | {
  subjectId: number
  characters: string
  level: number
  lessonPosition: number
  srsStage: number
  startedAt: string | null
  availableAt: string | null
  burnedAt: string | null
  correctCount: number
  incorrectCount: number
  updatedAt: string
}) {
  return {
    subjectId: r.subjectId,
    characters: r.characters,
    level: r.level,
    lessonPosition: r.lessonPosition,
    srsStage: r.srsStage,
    startedAt: r.startedAt,
    availableAt: r.availableAt,
    burnedAt: r.burnedAt,
    correctCount: r.correctCount,
    incorrectCount: r.incorrectCount,
    updatedAt: r.updatedAt,
  }
}
