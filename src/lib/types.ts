export type Role = 'coach' | 'athlete'

export interface Profile {
  id: string
  role: Role
  full_name: string
  email: string
  sport: string | null
  position: string | null
  team: string | null
  grad_year: number | null
  date_of_birth: string | null
  height_in: number | null
  weight_lb: number | null
  bats: string | null
  throws: string | null
  coach_notes: string | null
  created_at: string
}

export interface ProteusCategory {
  name: string
  detail?: string
  power_pct?: number | null
  accel_pct?: number | null
  watts?: number | null
}

export interface ProteusBalance {
  movement: string
  left_w?: number | null
  right_w?: number | null
}

export interface ProteusData {
  compared_with?: string
  headline?: string
  summary?: string
  overall?: {
    power_w?: number | null
    power_pct?: number | null
    accel?: number | null
    accel_pct?: number | null
    power_per_lb?: number | null
    power_per_lb_pct?: number | null
    power_age?: number | null
    power_rank?: string
  }
  categories?: ProteusCategory[]
  balance?: ProteusBalance[]
  chain?: { lower_mph?: number | null; core_mph?: number | null; upper_mph?: number | null; combined_mph?: number | null; lower_note?: string; core_note?: string; upper_note?: string }
  hitting?: {
    exit_velo?: number | null
    engine_mph?: number | null
    rotate_mph?: number | null
    thrust_mph?: number | null
    drive_mph?: number | null
    rotate_note?: string
    thrust_note?: string
    drive_note?: string
    note?: string
  }
  plan?: { strength?: string; power?: string; program_match?: string }
  coach_notes?: string
}

export interface TestRow {
  id: string
  athlete_id: string
  test_type: string
  title: string
  tested_on: string
  published: boolean
  data: ProteusData
  created_at: string
}

export interface Exercise {
  name: string
  sets?: string
  reps?: string
  load?: string
  notes?: string
}

export interface ProgramDay {
  name: string
  focus?: string
  exercises: Exercise[]
}

export interface ProgramRow {
  id: string
  athlete_id: string
  title: string
  phase: string | null
  overview: string | null
  start_date: string | null
  end_date: string | null
  status: 'draft' | 'active' | 'archived'
  days: ProgramDay[]
  created_at: string
}

export const PROTEUS_CATEGORIES: [string, string][] = [
  ['Lateral push', 'Lower body, side to side'],
  ['Vertical push', 'Lower body, jump'],
  ['Full body rotation', 'Legs, hips and trunk'],
  ['Diagonal push', 'Shoulder, across the body'],
  ['Elbow extension', 'Triceps'],
  ['Diagonal pull', 'Posterior shoulder'],
  ['Core rotation', 'Trunk'],
  ['Horizontal pull', 'Upper back'],
  ['Horizontal push', 'Chest'],
  ['Elbow flexion', 'Biceps'],
]

export const PROTEUS_BALANCE = [
  'Trunk rotation', 'Chest press', 'Biceps curl', 'Triceps extension',
  'PNF D2 flexion', 'PNF D2 extension', 'Horizontal row', 'Lateral bound',
]

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatHeight(inches: number | null | undefined): string {
  if (!inches) return ''
  return `${Math.floor(inches / 12)}'${Math.round(inches % 12)}"`
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return s[(v - 20) % 10] || s[v] || s[0]
}
