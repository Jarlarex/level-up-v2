import type { XpConfig } from './config'
import { daysBetween, isDayKey, type DayKey } from './dates'
import type { TrackingMode } from './types'

export interface EntryDraft {
  mode: TrackingMode
  dayKey: DayKey
  minutes?: number
  amount?: number
}

export type EntryProblem =
  | 'invalidDate'
  | 'future'
  | 'tooOld'
  | 'minutesRequired'
  | 'minutesInvalid'
  | 'tooLong'
  | 'amountRequired'
  | 'amountInvalid'

export const ENTRY_PROBLEM_TEXT: Record<EntryProblem, string> = {
  invalidDate: 'That date is not valid.',
  future: "You can't log something that hasn't happened yet.",
  tooOld: 'You can only backdate up to a week.',
  minutesRequired: 'Add how long you spent.',
  minutesInvalid: 'Minutes must be a positive number.',
  tooLong: 'One entry can be at most 12 hours. Split longer stretches.',
  amountRequired: 'Add how much you did.',
  amountInvalid: 'Amount must be a positive number.',
}

function positive(n: number | undefined): boolean {
  return n !== undefined && Number.isFinite(n) && n > 0
}

export function validateEntry(draft: EntryDraft, today: DayKey, config: XpConfig): EntryProblem[] {
  const problems: EntryProblem[] = []

  if (!isDayKey(draft.dayKey)) problems.push('invalidDate')
  else {
    const age = daysBetween(draft.dayKey, today)
    if (age < 0) problems.push('future')
    else if (age > config.maxBackdateDays) problems.push('tooOld')
  }

  const needsMinutes = draft.mode === 'time' || draft.mode === 'timeAmount'
  const needsAmount = draft.mode === 'amount' || draft.mode === 'timeAmount'

  if (draft.minutes !== undefined || needsMinutes) {
    if (draft.minutes === undefined) problems.push('minutesRequired')
    else if (!positive(draft.minutes)) problems.push('minutesInvalid')
    else if (draft.minutes > config.maxEntryMinutes) problems.push('tooLong')
  }

  if (needsAmount) {
    if (draft.amount === undefined) problems.push('amountRequired')
    else if (!positive(draft.amount)) problems.push('amountInvalid')
  }

  return problems
}
