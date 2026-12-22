import { createIsomorphicFn } from '@tanstack/react-start'
import { getCookie } from '@tanstack/react-start/server'
import { createStore, useSelector } from '@tanstack/react-store'
import { FUELS } from '#/lib/stations'
import type { Fuel } from '#/lib/stations'
import type { PlaceRef } from '#/lib/today'

/** The fuel and the place someone last chose for their front page. */
export interface Scope {
  fuel: Fuel
  /** Absent until one is picked: the server then guesses the town. */
  place?: PlaceRef
}

// A cookie rather than local storage, so the page the server sends is
// already theirs.
const COOKIE = 'gas_home'
const YEAR = 365 * 86_400

export function parseScope(value: string | undefined): Scope {
  const saved = new URLSearchParams(value)
  const city = saved.get('city')?.slice(0, 200)
  const region = saved.get('region')?.slice(0, 100)
  return {
    fuel: FUELS.find((f) => f === saved.get('fuel')) ?? 'regular',
    place: city ? { city } : region != null ? { region } : undefined,
  }
}

export const formatScope = ({ fuel, place }: Scope) =>
  new URLSearchParams({ fuel, ...place }).toString()

export const readScope = createIsomorphicFn()
  .server(() => parseScope(getCookie(COOKIE)))
  .client(() => {
    const cookie = document.cookie
      .split('; ')
      .find((c) => c.startsWith(`${COOKIE}=`))
    return parseScope(
      cookie && decodeURIComponent(cookie.slice(COOKIE.length + 1)),
    )
  })

/** Only what changed since the page loaded; the server never writes here. */
const scopeStore = createStore<Scope | null>(null)

export function useScope() {
  return useSelector(scopeStore, (chosen) => chosen) ?? readScope()
}

export function setScope(patch: Partial<Scope>) {
  const scope = { ...(scopeStore.state ?? readScope()), ...patch }
  document.cookie = `${COOKIE}=${encodeURIComponent(formatScope(scope))}; Path=/; Max-Age=${YEAR}; SameSite=Lax`
  scopeStore.setState(() => scope)
}
