import 'dotenv/config';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import tailwindcss from '@tailwindcss/vite';

function localAiMiddleware() {
  return {
    name: 'sushriq-local-ai-proxy',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.method !== 'POST' || (req.url !== '/api/ai/chat' && req.url !== '/api/ai/medicine-prices')) {
          return next();
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'GEMINI_API_KEY is not configured in .env' }));
          return;
        }

        let rawBody = '';
        for await (const chunk of req) {
          rawBody += chunk;
        }

        try {
          const body = JSON.parse(rawBody || '{}');
          const payload =
            req.url === '/api/ai/chat'
              ? {
                  ...(body.systemPrompt ? { systemInstruction: { parts: [{ text: body.systemPrompt }] } } : {}),
                  contents: (body.contents || []).slice(-12),
                  generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
                }
              : {
                  contents: [{ role: 'user', parts: [{ text: body.prompt || '' }] }],
                  generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
                };

          const upstream = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            }
          );

          const data = await upstream.json();
          res.statusCode = upstream.status;
          res.setHeader('Content-Type', 'application/json');

          if (!upstream.ok) {
            res.end(JSON.stringify({ error: data?.error?.message || 'Gemini request failed' }));
            return;
          }

          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          res.end(
            JSON.stringify(
              req.url === '/api/ai/chat' ? { reply: text.trim() } : { rawText: text }
            )
          );
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err?.message || 'Local AI proxy error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localAiMiddleware()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:3001',
        ws: true,
      },
    },
  },
});
