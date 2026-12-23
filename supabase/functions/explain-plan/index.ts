import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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

function buildManualExplanation(plan: Record<string, number>, langCode: string): string {
  const { widthFt, lengthFt, floors, bedrooms, plotAreaSqFt, groundBuiltUpSqFt, openAreaSqFt, totalBuiltUpSqFt } = plan;
  if (langCode === 'te') {
    return [
      `• ఏమి సరిపోతుంది: ${widthFt}x${lengthFt} అడుగుల (${plotAreaSqFt} sq ft) ప్లాట్‌లో ${floors} అంతస్తులో ${bedrooms} BHK సౌకర్యవంతంగా సరిపోతుంది (మొత్తం నిర్మాణ విస్తీర్ణం ${totalBuiltUpSqFt} sq ft).`,
      `• సమతుల్యత: ${groundBuiltUpSqFt} sq ft నిర్మాణానికి, ${openAreaSqFt} sq ft గాలి మరియు వెలుతురు కోసం ఖాళీగా ఉంచబడింది.`,
      `• ఆర్కిటెక్ట్‌ను అడగవలసిన 3 ప్రశ్నలు:`,
      `  1. ఈ ప్లాట్‌కు స్థానిక సెట్‌బ్యాక్ నియమాలు ఏమిటి?`,
      `  2. సహజ వెలుతురు, గాలి కోసం గదులను ఎలా అమర్చాలి?`,
      `  3. భవిష్యత్తులో పై అంతస్తు వేయడానికి పునాది సరిపోతుందా?`,
    ].join('\n');
  }
  if (langCode === 'ta') {
    return [
      `• என்ன பொருந்தும்: ${widthFt}x${lengthFt} அடி (${plotAreaSqFt} sq ft) மனையில் ${floors} தளத்தில் ${bedrooms} BHK வசதியாகப் பொருந்தும் (மொத்த கட்டிடப் பரப்பு ${totalBuiltUpSqFt} sq ft).`,
      `• சமநிலை: ${groundBuiltUpSqFt} sq ft கட்டிடத்திற்கும், ${openAreaSqFt} sq ft காற்றோட்டம் மற்றும் வெளிச்சத்திற்கும் ஒதுக்கப்பட்டுள்ளது.`,
      `• கட்டிடக் கலைஞரிடம் கேட்க 3 கேள்விகள்:`,
      `  1. இந்த மனைக்கு உள்ளூர் செட்பேக் விதிகள் என்ன?`,
      `  2. இயற்கை வெளிச்சம் மற்றும் காற்றோட்டத்திற்கு அறைகளை எப்படி அமைக்கலாம்?`,
      `  3. எதிர்காலத்தில் மேல் தளம் கட்ட அடித்தளம் போதுமானதா?`,
    ].join('\n');
  }
  return [
    `• What fits: On your ${widthFt}x${lengthFt} ft (${plotAreaSqFt} sq ft) plot, a ${bedrooms} BHK across ${floors} floor(s) fits comfortably with ${totalBuiltUpSqFt} sq ft total built-up area.`,
    `• Trade-offs: ${groundBuiltUpSqFt} sq ft is used for ground-floor rooms while ${openAreaSqFt} sq ft is kept open for setbacks, light, and ventilation.`,
    `• 3 questions for an architect:`,
    `  1. What are the exact local setback and road-width rules for this plot?`,
    `  2. How should we orient the living room and kitchen for natural light and airflow?`,
    `  3. Is the foundation sized if we decide to add another floor later?`,
  ].join('\n');
}

async function tryGroq(apiKey: string, model: string, systemPrompt: string, userPrompt: string): Promise<string | null> {
  if (!apiKey) return null;
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.4,
        max_tokens: 450,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

async function tryGemini(apiKey: string, model: string, systemPrompt: string, userPrompt: string): Promise<string | null> {
  if (!apiKey) return null;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch {
    return null;
  }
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

    const groqKey = Deno.env.get('GROQ_API_KEY') ?? '';
    const groqModel = Deno.env.get('GROQ_MODEL') || 'llama-3.1-8b-instant';
    const geminiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
    const geminiModel = Deno.env.get('GEMINI_MODEL') || 'gemini-2.0-flash';

    let source = 'groq';
    let explanation = await tryGroq(groqKey, groqModel, systemPrompt, userPrompt);

    if (!explanation) {
      source = 'gemini';
      explanation = await tryGemini(geminiKey, geminiModel, systemPrompt, userPrompt);
    }

    if (!explanation) {
      source = 'manual';
      explanation = buildManualExplanation(plan, langCode);
    } else {
      await adminClient.from('ai_usage').upsert(
        { user_id: userData.user.id, usage_date: today, call_count: currentCount + 1 },
        { onConflict: 'user_id,usage_date' }
      );
    }

    return new Response(
      JSON.stringify({ explanation, source }),
      { status: 200, headers }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Unexpected server error.' }), { status: 500, headers });
  }
});
