import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

let client: SupabaseClient | null = null

export function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/$/, '')
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(trimmed)) {
    throw new Error(
      'Invalid Supabase URL. In GitHub secrets, VITE_SUPABASE_URL must be exactly https://YOUR_REF.supabase.co (from Supabase → Project Settings → API → Project URL).'
    )
  }
  return trimmed
}

export function getSupabaseProjectUrl(): string | undefined {
  if (!rawUrl?.trim()) return undefined
  try {
    return normalizeSupabaseUrl(rawUrl)
  } catch {
    return undefined
  }
}

export function isSupabaseConfigured(): boolean {
  return !!(getSupabaseProjectUrl() && anonKey?.trim())
}

export function getSupabaseClient(): SupabaseClient {
  const url = getSupabaseProjectUrl()
  const key = anonKey?.trim()
  if (!url || !key) throw new Error('Supabase is not configured')
  if (!client) {
    client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  }
  return client
}

/** Fail in-app before the browser opens a host that cannot be reached. */
export async function probeSupabaseReachable(): Promise<void> {
  const url = getSupabaseProjectUrl()
  const key = anonKey?.trim()
  if (!url || !key) {
    throw new Error('Cloud sync is not configured.')
  }
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), 8000)
  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      method: 'GET',
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: ctrl.signal,
    })
    if (res.status >= 500) {
      throw new Error(
        `Pourfolio cloud is not responding (${res.status}). Check that the Supabase project is running.`
      )
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Pourfolio cloud is not responding')) {
      throw err
    }
    throw new Error(
      'The Supabase project URL in this build does not exist. In Supabase → Project Settings → API, copy Project URL (https://abcd.supabase.co), put that exact value in GitHub secret VITE_SUPABASE_URL, then redeploy.'
    )
  } finally {
    window.clearTimeout(timer)
  }
}
