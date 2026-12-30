import { exerciseFor, exercises, type Exercise } from './bank'
export type Answers = Record<string, number | boolean>
export type Attempt = { id: string; exerciseId: string; exerciseVersion: number; answers: Answers; completedAt: number; day: string; correctCount: number }
export type ListeningState = { version: 1; attempts: Attempt[]; drafts: Record<string, Answers>; recommendation?: { day: string; exerciseId: string } }
const empty = (): ListeningState => ({ version: 1, attempts: [], drafts: {} })
export function storageKey(accountId: string) { return 'shine-plan.listening.v1.' + (accountId ? 'account.' + accountId : 'device') }
export function readListening(key: string): ListeningState {
  try {
    const raw = localStorage.getItem(key); if (!raw) return empty()
    const value = JSON.parse(raw) as ListeningState
    if (value.version !== 1 || !Array.isArray(value.attempts) || !value.drafts || Array.isArray(value.drafts)) return empty()
    return value
  } catch { return empty() }
}
export const completed = (s: ListeningState, e: Exercise) => s.attempts.some(a => a.exerciseId === e.id && a.exerciseVersion === e.version)
export const latestAttempt = (s: ListeningState, e: Exercise) => [...s.attempts].reverse().find(a => a.exerciseId === e.id && a.exerciseVersion === e.version)
export function recommendation(s: ListeningState, day: string): Exercise {
  const saved = s.recommendation?.day === day && exerciseFor(s.recommendation.exerciseId)
  if (saved) return saved
  const finished = s.attempts.find(a => a.day === day)
  return (finished && exerciseFor(finished.exerciseId)) || exercises.find(e => !completed(s,e)) || exercises[0]
}
export function wrongExercises(s: ListeningState) {
  return exercises.map(e => {
    const last = latestAttempt(s,e)
    const wrongCount = last ? e.questions.filter(q => last.answers[q.id] !== q.answer).length : 0
    return { exercise:e, wrongCount }
  }).filter(x => x.wrongCount > 0)
}
export const score = (e: Exercise, answers: Answers) => e.questions.filter(q => answers[q.id] === q.answer).length
