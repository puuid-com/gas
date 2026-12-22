import { useEffect } from 'react'
import { toast } from 'sonner'
import { GEO_MESSAGES } from '#/lib/i18n'
import { locationStore } from '#/stores/location'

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
