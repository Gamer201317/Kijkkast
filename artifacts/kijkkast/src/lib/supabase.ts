import { createClient } from '@supabase/supabase-js';
import type { Database } from './kijkkast-api';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const client = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    })
  : null;

export function getSupabase() {
  if (!client) {
    throw new Error(
      'Kijkkast is nog niet gekoppeld aan Supabase. Volg de installatie-instructies voor GitHub Pages.',
    );
  }

  return client;
}
