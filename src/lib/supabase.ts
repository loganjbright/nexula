import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** False when the env vars are missing: the app then works offline with local progress only. */
export const supabaseConfigured = !!(url && key);

let client: Promise<SupabaseClient | null> | null = null;

/**
 * The Supabase client, loaded on first use as its own chunk so it doesn't delay the
 * 3D scene on first paint (most visitors never sign in).
 */
export function getSupabase(): Promise<SupabaseClient | null> {
  return client ??= !supabaseConfigured ? Promise.resolve(null)
    : import('@supabase/supabase-js').then(({ createClient }) => createClient(url!, key!, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          // Implicit flow: the magic link carries the session itself, so it works even
          // when the email opens in a different browser from the one that asked for it
          // (common when people arrive via TikTok/Instagram's in-app browser).
          flowType: 'implicit',
        },
      }));
}
