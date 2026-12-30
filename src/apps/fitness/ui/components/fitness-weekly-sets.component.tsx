import {
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUPS,
  type MuscleGroup,
} from '../../domain/fitness.constants'

const ROW = 21
const LEFT = 78
const RIGHT = 228
const MOST = 20

type WeeklySetsProps = {
  now: ReadonlyMap<MuscleGroup, number>
  plan: ReadonlyMap<MuscleGroup, number>
}

/** Sets a week for each muscle group: a ring for now, a dot for the plan. */
export const WeeklySets = ({ now, plan }: WeeklySetsProps) => {
  const groups = MUSCLE_GROUPS.filter(
    (group) => group !== 'full_body' || now.has(group) || plan.has(group),
  )
  const x = (sets: number) => LEFT + (Math.min(sets, MOST) / MOST) * (RIGHT - LEFT)
  return (
    <svg
      viewBox={`0 0 260 ${groups.length * ROW + 4}`}
      role="img"
      aria-label={groups
        .map(
          (group) =>
            `${MUSCLE_GROUP_LABELS[group]} ${now.get(group) ?? 0} now, ${plan.get(group) ?? 0} planned`,
        )
        .join('; ')}
      fontSize={13}
    >
      {groups.map((group, index) => {
        const y = index * ROW + 12
        const before = now.get(group) ?? 0
        const after = plan.get(group) ?? 0
        return (
          <g key={group}>
            <text y={y + 4} fill="var(--foreground)">
              {MUSCLE_GROUP_LABELS[group]}
            </text>
            <line x1={LEFT} x2={RIGHT} y1={y} y2={y} stroke="var(--border)" />
            <line
              x1={x(before)}
              x2={x(after)}
              y1={y}
              y2={y}
              stroke="var(--app-bar)"
              strokeWidth={4}
            />
            <circle
              cx={x(before)}
              cy={y}
              r={4.5}
              fill="var(--popover)"
              stroke="var(--muted-foreground)"
              strokeWidth={2}
            />
            <circle cx={x(after)} cy={y} r={5.5} fill="var(--app-bar)" />
            <text x={260} y={y + 4} textAnchor="end" fill="var(--foreground)">
              {after}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
