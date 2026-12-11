export type Film = {
  id: number
  title: string
  year: number
  runtime: number // minutes
  director: string
  cast: string[]
  castIds: number[]
  characters: string[] // same order as cast
  directorId?: number
  keywords: { id: number; name: string }[]
  stills: string[] // textless stills, 1280px
  genres: string[]
  countries: string[] // ISO codes, e.g. NG, US
  language?: string // original language, e.g. en, ja
  overview: string
  tagline?: string
  rating?: number // TMDB vote average, 0–10
  revenue?: number
  budget?: number
  backdrop?: string // full resolution, for a single still
  backdropSm?: string // 1280px, for split and mosaic
  poster?: string
  trailer?: string // YouTube key
}

export type More = {
  genres: string[] // extra genres, all must match
  decade: string // 'any' | '1940' | … | '2020'
  length: string // 'any' | 'short' | 'medium' | 'long'
  country: string // 'any' | ISO code
  gems: boolean // lesser-known films
}

export type MoodChoice = {
  feel: string
  got: string
  goodFor: string
  like: { id: number; title: string; year: number } | null
  more: More
}

export type WatchItem = {
  id: number
  title: string
  year: number
  genres: string[]
  runtime: number
  poster?: string
  watched: boolean
  addedAt: number
}
