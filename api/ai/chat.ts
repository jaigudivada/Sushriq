export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const { systemPrompt, contents } = req.body || {};
    if (!Array.isArray(contents) || contents.length === 0) {
      res.status(400).json({ error: 'Missing chat contents.' });
      return;
    }

    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
          contents,
        }),
      }
    );

    const data = await upstream.json();
    if (!upstream.ok) {
      res.status(upstream.status).json({ error: data?.error?.message || 'Gemini request failed' });
      return;
    }

    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    res.status(200).json({ reply: reply.trim() });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Internal AI proxy error' });
  }
}
