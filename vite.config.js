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

        const apiKey = process.env.GROQ_API_KEY;
        if (!apiKey) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'GROQ_API_KEY is not configured in .env' }));
          return;
        }

        let rawBody = '';
        for await (const chunk of req) {
          rawBody += chunk;
        }

        try {
          const body = JSON.parse(rawBody || '{}');
          let messages = [];
          if (req.url === '/api/ai/chat') {
            const sys = body.systemPrompt ? [{ role: 'system', content: body.systemPrompt }] : [];
            const history = (body.contents || []).slice(-12).map((c) => ({
              role: c.role === 'model' || c.role === 'assistant' ? 'assistant' : 'user',
              content: typeof c.parts?.[0]?.text === 'string' ? c.parts[0].text : JSON.stringify(c.parts || c)
            }));
            messages = [...sys, ...history];
          } else {
            messages = [
              { role: 'system', content: 'Return ONLY valid JSON array.' },
              { role: 'user', content: body.prompt || '' }
            ];
          }

          const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
              model: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
              messages,
              temperature: req.url === '/api/ai/chat' ? 0.3 : 0.4,
              max_tokens: req.url === '/api/ai/chat' ? 1024 : 4096,
            }),
          });

          const data = await upstream.json();
          res.statusCode = upstream.status;
          res.setHeader('Content-Type', 'application/json');

          if (!upstream.ok) {
            res.end(JSON.stringify({ error: data?.error?.message || 'Groq request failed' }));
            return;
          }

          const text = data?.choices?.[0]?.message?.content || '';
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
