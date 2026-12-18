import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';

const GROUNDING_CONFIG_PATH = path.resolve(process.cwd(), 'config/grounding.json');
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

function writeGroundingFlag(enabled: boolean, lastResult: string) {
  const payload = {
    GROUNDING_ENABLED: enabled,
    model: MODEL,
    lastCheckedAt: new Date().toISOString(),
    lastResult,
  };
  fs.writeFileSync(GROUNDING_CONFIG_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log('[grounding] Updated config/grounding.json:', JSON.stringify(payload, null, 2));
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    writeGroundingFlag(
      false,
      'GEMINI_API_KEY is not configured in .env. Add a free-tier key from Google AI Studio and re-run npm run test:grounding.'
    );
    return;
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Find the official Jan Aushadhi portal URL in India and briefly confirm its purpose.',
              },
            ],
          },
        ],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 256 },
      }),
    });

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `HTTP ${res.status}`;
      console.error(`[grounding] Failed (${res.status}): ${msg}`);
      writeGroundingFlag(false, `HTTP ${res.status}: ${msg}`);
      return;
    }

    const candidate = data?.candidates?.[0];
    const text = candidate?.content?.parts?.map((p: any) => p.text || '').join('') || '';
    const chunks = candidate?.groundingMetadata?.groundingChunks || [];
    const urls = chunks
      .map((c: any) => c?.web?.uri)
      .filter((u: unknown): u is string => typeof u === 'string' && u.startsWith('http'));

    console.log('[grounding] Model response:', text.trim());
    console.log('[grounding] Grounded URLs returned:', urls.length);
    urls.forEach((u: string) => console.log('  -', u));

    if (urls.length > 0) {
      writeGroundingFlag(true, `Success: ${urls.length} grounded URL(s) returned on ${MODEL}`);
    } else {
      writeGroundingFlag(
        false,
        `Response succeeded on ${MODEL} but returned 0 grounded URLs; disabling automatic web collection.`
      );
    }
  } catch (err: any) {
    const msg = err?.name === 'AbortError' ? 'Request timed out (15s)' : err?.message || String(err);
    console.error('[grounding] Error:', msg);
    writeGroundingFlag(false, msg);
  } finally {
    clearTimeout(timer);
  }
}

main();
