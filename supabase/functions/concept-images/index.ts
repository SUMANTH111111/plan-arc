import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ALLOWED_ORIGINS = new Set([
  'https://sumanth111111.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const DAILY_LIMIT = 5;

function corsHeaders(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.has(origin) ? origin : 'https://sumanth111111.github.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function generateOneImage(
  accountId: string,
  apiToken: string,
  model: string,
  prompt: string
): Promise<string | null> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt, steps: 4 }),
  });

  if (!res.ok) return null;

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const json = await res.json();
    const b64 = json?.result?.image;
    return typeof b64 === 'string' && b64.length > 0 ? `data:image/jpeg;base64,${b64}` : null;
  }

  const buf = await res.arrayBuffer();
  if (!buf.byteLength) return null;
  return `data:image/png;base64,${arrayBufferToBase64(buf)}`;
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const headers = { ...corsHeaders(origin), 'Content-Type': 'application/json' };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Please log in to use AI.' }), { status: 401, headers });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const cfAccountId = Deno.env.get('CLOUDFLARE_ACCOUNT_ID') ?? '';
    const cfApiToken = Deno.env.get('CLOUDFLARE_API_TOKEN') ?? '';
    const cfModel = Deno.env.get('CLOUDFLARE_IMAGE_MODEL') || '@cf/black-forest-labs/flux-1-schnell';

    if (!cfAccountId || !cfApiToken) {
      return new Response(
        JSON.stringify({ error: 'Concept image generator is not configured yet.' }),
        { status: 503, headers }
      );
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Please log in to use AI.' }), { status: 401, headers });
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);
    const today = new Date().toISOString().slice(0, 10);
    const { data: usageRow } = await adminClient
      .from('ai_usage')
      .select('call_count')
      .eq('user_id', userData.user.id)
      .eq('usage_date', today)
      .maybeSingle();

    const currentCount = usageRow?.call_count ?? 0;
    if (currentCount >= DAILY_LIMIT) {
      return new Response(
        JSON.stringify({ error: 'Daily limit of 5 AI calls reached. Please try again tomorrow.' }),
        { status: 429, headers }
      );
    }

    const body = await req.json().catch(() => null);
    const floors = body?.floors === 2 ? 'two-story' : 'single-story';
    const bedrooms = Math.max(1, Math.min(4, Math.round(Number(body?.bedrooms) || 2)));
    const style = ['Modern', 'Minimalist', 'Traditional', 'Courtyard'].includes(body?.style)
      ? body.style
      : 'Modern';
    const parking = body?.parking === 'car' ? 'with covered car porch' : body?.parking === 'bike' ? 'with scooter porch' : '';

    const prompts = [
      `Architectural exterior visualization of a ${style.toLowerCase()} ${floors} Indian ${bedrooms}BHK residential home ${parking}, natural daylight, clean plaster facade, realistic photography`,
      `Front-angle architectural concept of a ${style.toLowerCase()} ${floors} Indian family house ${parking}, small garden plants, warm neutral colors, airy windows, photorealistic`,
      `Corner daylight elevation concept of a ${style.toLowerCase()} ${floors} ${bedrooms}BHK house in South India, shaded balcony, clean modern lines, architectural rendering`,
    ];

    const results = await Promise.all(
      prompts.map((p) => generateOneImage(cfAccountId, cfApiToken, cfModel, p))
    );
    const images = results.filter((img): img is string => Boolean(img));

    if (images.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Could not generate concept pictures right now. Please try again later.' }),
        { status: 502, headers }
      );
    }

    await adminClient.from('ai_usage').upsert(
      { user_id: userData.user.id, usage_date: today, call_count: currentCount + 1 },
      { onConflict: 'user_id,usage_date' }
    );

    return new Response(
      JSON.stringify({ images, label: 'Concept only, not a buildable design' }),
      { status: 200, headers }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Unexpected server error.' }), { status: 500, headers });
  }
});
