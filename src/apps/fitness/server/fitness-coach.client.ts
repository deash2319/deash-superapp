import type { FitnessCoach } from '../application/fitness.ports'
import { draftRoutineAction, estimateCaloriesAction, formTipsAction } from './fitness-coach.actions'

/**
 * The coach as the browser sees it: each call is a server action, so Gemini and its key stay on
 * the server. Safe to import from client components.
 */
export const actionsCoach: FitnessCoach = {
  draftRoutine: (ask) => draftRoutineAction(ask),
  formTips: (ask) => formTipsAction(ask),
  estimateCalories: (ask) => estimateCaloriesAction(ask),
}
