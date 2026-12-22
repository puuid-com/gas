import { useSyncExternalStore } from 'react'

/** Tailwind's `lg`, from where the list sits beside the map. */
const WIDE = '(min-width: 64rem)'

function subscribe(onChange: () => void) {
  const media = matchMedia(WIDE)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** Room for the list beside the map. Only for what never renders on the server. */
export const useWide = () =>
  useSyncExternalStore(subscribe, () => matchMedia(WIDE).matches)
