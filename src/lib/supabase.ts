import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars');
}

// The API routes rely on the service role key to bypass row-level security.
// An anon / publishable key "works" for reads but every write fails with
// "new row violates row-level security policy", so refuse it up front.
function keyRole(key: string): string | null {
  if (key.startsWith('sb_secret_')) return 'service_role';
  if (key.startsWith('sb_publishable_')) return 'anon';
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role ?? null;
  } catch {
    return null;
  }
}
if (keyRole(supabaseKey) === 'anon') {
  throw new Error(
    'SUPABASE_SERVICE_ROLE_KEY is the anon (public) key. Use the service_role secret key from ' +
    'Supabase Dashboard → Project Settings → API Keys.',
  );
}

// Server-side client with service role key — bypasses RLS for API routes
const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

export default supabase;
