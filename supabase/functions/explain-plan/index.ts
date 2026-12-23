import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { runTextAiWithFallback } from '../_shared/textAi.ts';

const ALLOWED_ORIGINS = new Set([
  'https://sumanth111111.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const DAILY_LIMIT = 5;
const LANG_NAMES: Record<string, string> = {
  en: 'English',
  te: 'Telugu',
  ta: 'Tamil',
};

function corsHeaders(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.has(origin) ? origin : 'https://sumanth111111.github.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function validateExplanation(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed.length >= 20 ? trimmed.slice(0, 2000) : null;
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
    const plan = body?.plan;
    const langCode = LANG_NAMES[body?.language] ? body.language : 'en';

    if (!plan || typeof plan.plotAreaSqFt !== 'number' || typeof plan.groundBuiltUpSqFt !== 'number') {
      return new Response(JSON.stringify({ error: 'Invalid plot plan data.' }), { status: 400, headers });
    }

    const systemPrompt = [
      'You are a helpful Indian residential building assistant.',
      `Respond in ${LANG_NAMES[langCode]} using simple, clear language.`,
      'Explain: (1) What fits comfortably in this plot, (2) Key trade-offs, (3) 3 practical questions to ask an architect.',
      'STRICT RULE: Never change, recalculate, or invent any measurements, costs, or legal/setback rules. Only refer to the numbers given.',
    ].join(' ');

    const userPrompt = `Plot: ${plan.widthFt}x${plan.lengthFt} ft (${plan.plotAreaSqFt} sq ft), ${plan.floors} floor(s), ${plan.bedrooms} bedroom(s), Budget: ₹${plan.budgetLakhs || 'N/A'} lakhs, Parking: ${plan.parking || 'none'}, Vastu: ${plan.vastu || 'flexible'}. Ground built-up: ${plan.groundBuiltUpSqFt} sq ft, Open/setback: ${plan.openAreaSqFt} sq ft, Total built-up: ${plan.totalBuiltUpSqFt} sq ft.`;

    const aiRes = await runTextAiWithFallback<string>({
      fnName: 'explain-plan',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      jsonMode: false,
      maxTokens: 900,
      temperature: 0.4,
      timeoutMs: 10_000,
      validate: validateExplanation,
    });

    if (!aiRes.ok || !aiRes.value) {
      return new Response(
        JSON.stringify({ error: 'AI is unavailable right now', source: 'none' }),
        { status: 503, headers }
      );
    }

    await adminClient.from('ai_usage').upsert(
      { user_id: userData.user.id, usage_date: today, call_count: currentCount + 1 },
      { onConflict: 'user_id,usage_date' }
    );

    return new Response(
      JSON.stringify({ explanation: aiRes.value, source: aiRes.provider }),
      { status: 200, headers }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Unexpected server error.' }), { status: 500, headers });
  }
});
