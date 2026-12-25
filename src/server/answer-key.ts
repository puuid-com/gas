import { appVersion } from '#/lib/version'
import { site } from '#/site'

/** The hourly check runs on the hour and is saved within this long. */
const SETTLED = 120
/** Sooner than the next check, in case one runs late. */
const LONGEST = 600

/**
 * Where an answer is kept, and for how many seconds. A new version of the site
 * may need more than the last one's answers say, so each keeps its own.
 */
export function answerKey(
  key: ReadonlyArray<string | undefined>,
  at: number,
  version = appVersion,
) {
  const now = Math.floor(at / 1000) - SETTLED
  const hour = Math.floor(now / 3600)
  const path = key.map((part) => encodeURIComponent(part ?? '')).join('/')
  return {
    url: `${site.url}/_answers/${version}/${hour}/${path}`,
    maxAge: Math.min(LONGEST, (hour + 1) * 3600 - now),
  }
}
