import react from '@vitejs/plugin-react'
import { HttpsProxyAgent } from 'https-proxy-agent'
import { defineConfig, loadEnv } from 'vite'

// In dev, /api/tmdb/* is proxied straight to TMDB with your read token,
// so the token never ships in the browser bundle.
// In production, api/tmdb.ts (a Vercel function) does the same job.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const token = env.TMDB_TOKEN
  // Only used if your network makes you go through a proxy (HTTPS_PROXY set).
  const outbound = process.env.HTTPS_PROXY || process.env.https_proxy
  return {
    base: './',
    plugins: [react()],
    server: {
      proxy: token
        ? {
            '/api/tmdb': {
              target: 'https://api.themoviedb.org/3',
              changeOrigin: true,
              rewrite: (p) => p.replace(/^\/api\/tmdb/, ''),
              headers: { Authorization: `Bearer ${token}` },
              ...(outbound ? { agent: new HttpsProxyAgent(outbound) } : {}),
            },
          }
        : undefined,
    },
  }
})
