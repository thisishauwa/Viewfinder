// Vercel edge proxy: /api/tmdb/<path>?<query> -> https://api.themoviedb.org/3/<path>?<query>
// vercel.json rewrites /api/tmdb/<path> to /api/tmdb?path=<path>.
// TMDB_TOKEN (your TMDB "API Read Access Token") lives in the project's environment variables.
export const config = { runtime: 'edge' }

const ALLOWED = /^(movie|search|discover|genre|configuration|person|trending)\b/

export default async function handler(req: Request): Promise<Response> {
  const token = process.env.TMDB_TOKEN
  if (!token) return new Response('TMDB_TOKEN not set', { status: 501 })

  const url = new URL(req.url)
  const fromRewrite = url.searchParams.get('path')
  const path = (fromRewrite ?? url.pathname.replace(/^\/api\/tmdb\/?/, '')).replace(/^\/+/, '')
  url.searchParams.delete('path')
  if (!ALLOWED.test(path)) return new Response('Not allowed', { status: 403 })

  const qs = url.searchParams.toString()
  const upstream = await fetch(`https://api.themoviedb.org/3/${path}${qs ? `?${qs}` : ''}`, {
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
