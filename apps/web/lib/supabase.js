'use client';

import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * The Supabase client for the browser, or null when Supabase is not configured
 * (then Chalkline still works, with guest names and progress kept in the browser).
 * It uses the publishable key, so everything it can do is limited by row level security.
 */
export const supabase =
  typeof window !== 'undefined' && url && key
    ? createClient(url, key, {
        auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true },
      })
    : null;

export const authEnabled = Boolean(url && key);
