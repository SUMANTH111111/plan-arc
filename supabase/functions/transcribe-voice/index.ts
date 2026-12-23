import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ALLOWED_ORIGINS = new Set([
  'https://sumanth111111.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const DAILY_LIMIT = 5;
const ALLOWED_MIME = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/m4a',
]);

function corsHeaders(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.has(origin) ? origin : 'https://sumanth111111.github.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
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
      return new Response(JSON.stringify({ error: 'Please log in to use voice input.' }), { status: 401, headers });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const groqKey = Deno.env.get('GROQ_API_KEY') ?? '';
    const whisperModel = Deno.env.get('GROQ_WHISPER_MODEL') || 'whisper-large-v3-turbo';

    if (!groqKey) {
      return new Response(JSON.stringify({ error: 'Voice transcription is not configured.' }), { status: 503, headers });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Please log in to use voice input.' }), { status: 401, headers });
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
    const audioBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64 : '';
    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.split(';')[0].trim() : 'audio/webm';
    const mimeType = ALLOWED_MIME.has(rawMime) ? rawMime : 'audio/webm';

    if (!audioBase64 || audioBase64.length > 4_000_000) {
      return new Response(JSON.stringify({ error: 'Audio clip is missing or too large (max ~3 MB).' }), { status: 400, headers });
    }

    const ext = mimeType.includes('mp4') || mimeType.includes('m4a')
      ? 'm4a'
      : mimeType.includes('wav')
        ? 'wav'
        : mimeType.includes('ogg')
          ? 'ogg'
          : mimeType.includes('mpeg')
            ? 'mp3'
            : 'webm';

    const bytes = base64ToUint8Array(audioBase64);
    const form = new FormData();
    form.append('file', new Blob([bytes], { type: mimeType }), `voice.${ext}`);
    form.append('model', whisperModel);
    form.append('response_format', 'json');

    const groqRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
    });

    if (!groqRes.ok) {
      return new Response(
        JSON.stringify({ error: `Voice service unavailable (${groqRes.status}).` }),
        { status: 502, headers }
      );
    }

    const groqData = await groqRes.json();
    const transcript = typeof groqData?.text === 'string' ? groqData.text.trim() : '';
    if (!transcript) {
      return new Response(JSON.stringify({ error: 'Could not hear speech clearly. Try again.' }), { status: 502, headers });
    }

    await adminClient.from('ai_usage').upsert(
      { user_id: userData.user.id, usage_date: today, call_count: currentCount + 1 },
      { onConflict: 'user_id,usage_date' }
    );

    return new Response(JSON.stringify({ text: transcript }), { status: 200, headers });
  } catch {
    return new Response(JSON.stringify({ error: 'Unexpected server error.' }), { status: 500, headers });
  }
});
