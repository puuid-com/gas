import { getRequest } from '@tanstack/react-start/server'
import { cityKey } from '#/lib/cities'

/**
 * The Quebec town Cloudflare places this visitor's network in, as a city id.
 * It only picks what the front page opens on, and is never saved.
 */
export function visitorCity() {
  const { cf } = getRequest() as Request<unknown, IncomingRequestCfProperties>
  return cf?.country === 'CA' && cf.regionCode === 'QC' && cf.city
    ? cityKey(cf.city)
    : undefined
}
