import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-key')

/** Calls the coach-only admin function and returns its JSON, throwing a readable error. */
export async function adminAthletes<T = { ok?: boolean; id?: string }>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('admin-athletes', { body })
  if (error) {
    let message = error.message
    try {
      const ctx = (error as { context?: Response }).context
      const parsed = ctx ? await ctx.json() : null
      if (parsed?.error) message = parsed.error
    } catch {
      /* keep the generic message */
    }
    throw new Error(message)
  }
  if (data?.error) throw new Error(data.error)
  return data as T
}
