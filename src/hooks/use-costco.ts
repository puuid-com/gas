import { useSyncExternalStore } from 'react'
import { prefsStore } from '#/stores/prefs'

const subscribe = (onChange: () => void) => {
  const subscription = prefsStore.subscribe(onChange)
  return () => subscription.unsubscribe()
}

/** Whether Costco counts, for prices the server also draws: there, it does. */
export const useCostco = () =>
  useSyncExternalStore(
    subscribe,
    () => prefsStore.state.costco,
    () => true,
  )
