import { waitUntil } from 'cloudflare:workers'
import { site } from '#/site'

// The DOM's types know the browser's caches, not the Workers' default one.
const edge = () => (caches as unknown as { default: Cache }).default

/** The hourly check runs on the hour and is saved within this long. */
const SETTLED = 120
/** Sooner than the next check, in case one runs late. */
const LONGEST = 600

/**
 * What the price history says is the same for everyone until the next check,
 * so one visitor's answer is kept at the edge for the ones who follow.
 */
export async function sharedAnswer<T>(
  key: ReadonlyArray<string | undefined>,
  answer: () => Promise<T>,
): Promise<T> {
  const now = Math.floor(Date.now() / 1000) - SETTLED
  const hour = Math.floor(now / 3600)
  const path = key.map((part) => encodeURIComponent(part ?? '')).join('/')
  const url = `${site.url}/_answers/${hour}/${path}`
  const kept = await edge().match(url)
  if (kept) return kept.json()

  const value = await answer()
  const maxAge = Math.min(LONGEST, (hour + 1) * 3600 - now)
  waitUntil(
    edge().put(
      url,
      Response.json(value, {
        headers: { 'cache-control': `public, max-age=${maxAge}` },
      }),
    ),
  )
  return value
}
