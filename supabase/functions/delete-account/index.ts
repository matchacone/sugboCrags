// Supabase Edge Function: permanently delete the authenticated caller's account & storage folder.
// Satisfies Apple App Store Guideline 5.1.1(v) and Google Play account-deletion requirements.
// Service role key is only ever read server-side from Deno env.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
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
  const adminClient = createClient(supabaseUrl, serviceKey);

  // Best-effort cleanup of uploaded photos under {userId}/.
  const { data: folders } = await adminClient.storage.from('activity-photos').list(userId, { limit: 100 });
  if (folders && folders.length > 0) {
    const pathsToRemove: string[] = [];
    for (const entry of folders) {
      if (entry.id) {
        pathsToRemove.push(`${userId}/${entry.name}`);
      } else {
        const { data: nested } = await adminClient.storage.from('activity-photos').list(`${userId}/${entry.name}`, { limit: 100 });
        for (const f of nested ?? []) pathsToRemove.push(`${userId}/${entry.name}/${f.name}`);
      }
    }
    if (pathsToRemove.length > 0) {
      await adminClient.storage.from('activity-photos').remove(pathsToRemove);
    }
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
  if (deleteError) {
    return json({ error: 'Failed to delete account' }, 500);
  }

  return json({ deleted: true }, 200);
});
