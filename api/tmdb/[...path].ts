// Vercel serverless proxy: /api/tmdb/<path>?<query> -> https://api.themoviedb.org/3/<path>?<query>
// Set TMDB_TOKEN (your TMDB "API Read Access Token") in the project's environment variables.
export const config = { runtime: 'edge' }

const ALLOWED = /^(movie|search|discover|genre|configuration|person|trending)\b/

export default async function handler(req: Request): Promise<Response> {
  const token = process.env.TMDB_TOKEN
  if (!token) return new Response('TMDB_TOKEN not set', { status: 501 })

  const url = new URL(req.url)
  const path = url.pathname.replace(/^\/api\/tmdb\/?/, '')
  if (!ALLOWED.test(path)) return new Response('Not allowed', { status: 403 })

  const upstream = await fetch(`https://api.themoviedb.org/3/${path}${url.search}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  })
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 's-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
