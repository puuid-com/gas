import { DAY } from './history'
import { clock, dayStart } from './price-patterns'
import type { LngLat } from './geo'

const HOUR = 3600
const rad = (degrees: number) => (degrees * Math.PI) / 180
/** 1 January 2000 at noon, in days since 1970: sun tables count from it. */
const EPOCH = 10957.5
/** The sun shows before its centre does: it's wide, and air bends its light. */
const HORIZON = -0.833

/** How high the sun is, in degrees, by the Astronomical Almanac's short sum. */
export function sunAltitude(at: number, { lat, lng }: LngLat) {
  const days = at / DAY - EPOCH
  const orbit = rad(357.528 + 0.9856003 * days)
  const along = rad(
    280.46 +
      0.9856474 * days +
      1.915 * Math.sin(orbit) +
      0.02 * Math.sin(2 * orbit),
  )
  const tilt = rad(23.439 - 4e-7 * days)
  const east = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along))
  const north = Math.asin(Math.sin(tilt) * Math.sin(along))
  const turned = rad(280.46062 + 360.98564737 * days + lng) - east
  return (
    Math.asin(
      Math.sin(rad(lat)) * Math.sin(north) +
        Math.cos(rad(lat)) * Math.cos(north) * Math.cos(turned),
    ) / rad(1)
  )
}

/**
 * When the sun comes up and goes down, on the day with this noon. It does both
 * every day of the year anywhere in Quebec.
 */
export function sunTimes(noon: number, place: LngLat) {
  const highest = (Math.floor(noon / DAY) + 0.5 - place.lng / 360) * DAY
  const crossing = (night: number, day: number) => {
    while (Math.abs(day - night) > 1) {
      const middle = (night + day) / 2
      if (sunAltitude(middle, place) < HORIZON) night = middle
      else day = middle
    }
    return Math.round(day)
  }
  return {
    rise: crossing(highest - DAY / 2, highest),
    set: crossing(highest + DAY / 2, highest),
  }
}

export interface Sky {
  /** How high the sun is every half hour, from the first to the last. */
  altitudes: Array<number>
  /** When it rises or sets, in hours from the start. */
  turns: Array<number>
}

/** The sun over the hours that follow a moment. */
export function skyOver(from: number, hours: number, place: LngLat): Sky {
  const turns = []
  const last = clock(from + hours * HOUR).noon
  for (let { noon } = clock(from); noon <= last; noon += DAY) {
    const { rise, set } = sunTimes(noon, place)
    turns.push(...[rise, set].map((at) => (at - from) / HOUR))
  }
  return {
    altitudes: Array.from({ length: hours * 2 + 1 }, (_, i) =>
      sunAltitude(from + (i * HOUR) / 2, place),
    ),
    turns: turns.filter((hour) => hour > 0 && hour < hours),
  }
}

/** The sun over a day of Quebec's clock, from midnight to midnight. */
export const skyOfDay = (noon: number, place: LngLat) =>
  skyOver(dayStart(noon), 24, place)
