# viewfinder <3

Find out what to see next. A cozy film web app with three parts:

- **Pick a film.** Build a sentence ("a film that feels *nostalgic*, got *romance*, good for *a night alone*, kind of like *Notorious*"). Open **Be more specific** to add genres, a decade, a length, a country, or hidden gems only. You get one pick over its own film still, with a trailer that plays in the app. **Another pick** keeps your sentence and finds a different film; **start over** takes you back to change it.
- **Game show.** Five rounds: Spot the difference (which came first / runs longer / rates higher / earned more), Clue ladder (fewer clues, more points), Cast connect, and Name that line (tagline or plot with the title blacked out). The background shows the films in play without giving the answer away, then the answer's still once you've guessed. Streak bonuses, best score, save any film from the recap.
- **Watchlist.** Yet to watch / watched, mark as watched, remove.

No sign-in. The watchlist and best score are saved in the browser you use.

Stack: Vite + React + TypeScript, plain CSS. Fonts: Instrument Serif and Instrument Sans.

## Run it

```bash
npm install
npm run dev
```

Your TMDB token is already in `.env.local` (git ignores that file). To change it, edit the `TMDB_TOKEN=` line and restart `npm run dev`.

The token never reaches the browser. In dev, Vite proxies `/api/tmdb/*` and adds it (see `vite.config.ts`). In production, `api/tmdb/[...path].ts` does the same as a Vercel edge function.

## Deploy (Vercel)

1. Push to GitHub and import the repo in Vercel (framework: Vite).
2. Add `TMDB_TOKEN` under Project → Settings → Environment Variables.
3. Deploy.

## Where things live

| File | What it does |
| --- | --- |
| `src/lib/tmdb.ts` | TMDB client: details with credits and trailer, search, discover, recommendations |
| `src/lib/mood.ts` | Sentence options, the "be more specific" filters, and how they become a TMDB query |
| `src/lib/game.ts` | Builds an episode of rounds from a pool of well-known films |
| `src/lib/store.ts` | Watchlist and best score in localStorage |
| `src/screens/*` | Splash, Home, Pick, Show, Watchlist |

## Before going public

TMDB's terms ask apps to credit them ("This product uses the TMDB API but is not endorsed or certified by TMDB.") and show their logo somewhere, such as an About page.
