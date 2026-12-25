import { waitUntil } from 'cloudflare:workers'
import { answerKey } from './answer-key'

// The DOM's types know the browser's caches, not the Workers' default one.
const edge = () => (caches as unknown as { default: Cache }).default

/**
 * What the price history says is the same for everyone until the next check,
 * so one visitor's answer is kept at the edge for the ones who follow.
 */
export async function sharedAnswer<T>(
  key: ReadonlyArray<string | undefined>,
  answer: () => Promise<T>,
): Promise<T> {
  const { url, maxAge } = answerKey(key, Date.now())
  const kept = await edge().match(url)
  if (kept) return kept.json()

  const value = await answer()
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
