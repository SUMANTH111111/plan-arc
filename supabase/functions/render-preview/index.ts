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
      return new Response(JSON.stringify({ error: 'Please log in to use AI preview.' }), { status: 401, headers });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const cfAccountId = Deno.env.get('CLOUDFLARE_ACCOUNT_ID') ?? '';
    const cfApiToken = Deno.env.get('CLOUDFLARE_API_TOKEN') ?? '';
    const cfModel =
      Deno.env.get('CLOUDFLARE_IMG2IMG_MODEL') ||
      '@cf/black-forest-labs/flux-1-schnell';

    if (!cfAccountId || !cfApiToken) {
      return new Response(
        JSON.stringify({ error: 'AI mood preview is not configured yet.' }),
        { status: 503, headers }
      );
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Please log in to use AI preview.' }), { status: 401, headers });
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
    const imageBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64 : '';
    const style = typeof body?.style === 'object' && body.style ? body.style : {};

    if (!imageBase64 || imageBase64.length > 1_450_000) {
      return new Response(
        JSON.stringify({ error: 'Invalid 3D screenshot. Please capture a smaller view.' }),
        { status: 400, headers }
      );
    }

    const wallColor = String(style.wallColor || 'warm-white').slice(0, 30);
    const roofType = String(style.roofType || 'parapet').slice(0, 30);
    const material = String(style.material || 'plaster').slice(0, 30);
    const prompt = `Photorealistic architectural exterior photo of this exact Indian residential house massing, ${wallColor} walls, ${roofType} roof, ${material} finish, soft natural daylight, greenery, clean road foreground, architectural photography`;

    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccountId)}/ai/run/${cfModel}`;
    const bodyPayload = cfModel.includes('flux-1-schnell')
      ? { prompt, steps: 4 }
      : { prompt, image_b64: imageBase64, strength: 0.65, num_steps: 12 };

    const cfRes = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfApiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyPayload),
    });

    if (!cfRes.ok) {
      return new Response(
        JSON.stringify({ error: `AI mood picture unavailable right now (${cfRes.status}).` }),
        { status: 502, headers }
      );
    }

    const contentType = cfRes.headers.get('content-type') || '';
    let dataUrl = '';
    if (contentType.includes('application/json')) {
      const json = await cfRes.json();
      const outB64 = json?.result?.image;
      if (typeof outB64 === 'string' && outB64.length > 0) {
        dataUrl = `data:image/jpeg;base64,${outB64}`;
      }
    } else {
      const buf = await cfRes.arrayBuffer();
      if (buf.byteLength > 0) {
        dataUrl = `data:image/png;base64,${arrayBufferToBase64(buf)}`;
      }
    }

    if (!dataUrl) {
      return new Response(JSON.stringify({ error: 'No preview returned.' }), { status: 502, headers });
    }

    await adminClient.from('ai_usage').upsert(
      { user_id: userData.user.id, usage_date: today, call_count: currentCount + 1 },
      { onConflict: 'user_id,usage_date' }
    );

    return new Response(
      JSON.stringify({ image: dataUrl, label: 'AI mood picture' }),
      { status: 200, headers }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Unexpected server error.' }), { status: 500, headers });
  }
});
