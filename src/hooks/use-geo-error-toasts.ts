import { useEffect } from 'react'
import { toast } from 'sonner'
import { locationStore } from '#/stores/location'
import { m } from '#/paraglide/messages'
import type { GeoStatus } from '#/stores/location'

export const GEO_MESSAGES: Partial<Record<GeoStatus, () => string>> = {
  denied: m.geo_denied,
  unavailable: m.geo_unavailable,
  timeout: m.geo_timeout,
  unsupported: m.geo_unsupported,
}

/** Surface geolocation failures once per transition, not on every retry. */
export function useGeoErrorToasts() {
  useEffect(() => {
    let previous = locationStore.state.status
    const sub = locationStore.subscribe(({ status, fix }) => {
      const message = GEO_MESSAGES[status]
      // Once located, a brief GPS dropout isn't worth a toast.
      if (status !== previous && message && !(fix && status !== 'denied')) {
        toast.error(message(), { id: 'geo' })
      }
      previous = status
    })
    return () => sub.unsubscribe()
  }, [])
}
