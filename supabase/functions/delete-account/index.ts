// Supabase Edge Function: permanently delete the authenticated caller's account & storage folder.
// Satisfies Apple App Store Guideline 5.1.1(v) and Google Play account-deletion requirements.
// Service role key is only ever read server-side from Deno env.

import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2.120.1';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const PAGE_SIZE = 100;

function json(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

async function listAllPaths(adminClient: SupabaseClient, prefix: string): Promise<string[]> {
  const paths: string[] = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await adminClient.storage
      .from('activity-photos')
      .list(prefix, { limit: PAGE_SIZE, offset });
    if (error) {
      console.error(`delete-account: storage list failed for ${prefix}:`, error.message);
      break;
    }
    if (!data || data.length === 0) break;
    for (const entry of data) {
      const fullPath = `${prefix}/${entry.name}`;
      if (entry.id) {
        paths.push(fullPath);
      } else {
        const nested = await listAllPaths(adminClient, fullPath);
        paths.push(...nested);
      }
    }
    if (data.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }
  return paths;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'Missing Authorization header' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json({ error: 'Server misconfigured' }, 500);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return json({ error: 'Unauthorized' }, 401);
  }

  const userId = userData.user.id;
  const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
  const adminClient = createClient(supabaseUrl, serviceKey);

  // Paginated cleanup of all uploaded photos under {userId}/.
  const pathsToRemove = await listAllPaths(adminClient, userId);
  for (let i = 0; i < pathsToRemove.length; i += PAGE_SIZE) {
    const batch = pathsToRemove.slice(i, i + PAGE_SIZE);
    const { error: removeError } = await adminClient.storage.from('activity-photos').remove(batch);
    if (removeError) {
      console.error('delete-account: storage remove failed:', removeError.message);
    }
  }

  // Best-effort revoke active sessions before deleting the auth user.
  if (jwt) {
    const { error: signOutError } = await adminClient.auth.admin.signOut(jwt, 'global');
    if (signOutError) {
      console.error('delete-account: global signOut warning:', signOutError.message);
    }
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error('delete-account: deleteUser failed:', deleteError.message);
    return json({ error: 'Failed to delete account' }, 500);
  }

  return json({ deleted: true }, 200);
});
