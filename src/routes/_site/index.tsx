import {
  IconArrowRight,
  IconArrowUpRight,
  IconChartLine,
  IconRoute,
} from '@tabler/icons-react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import quebecRoad from '#/assets/quebec-road.webp'
import { Button } from '#/components/ui/button'
import { searchSchema } from '#/lib/map-search'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/_site/')({
  beforeLoad: ({ location }) => {
    // Older station, trip and filtered-map links used the homepage.
    if (
      Object.keys(location.search).some((key) =>
        Object.hasOwn(searchSchema.shape, key),
      )
    ) {
      throw redirect({
        to: '/map',
        search: searchSchema.parse(location.search),
        replace: true,
      })
    }
  },
  component: Landing,
})

function Landing() {
  return (
    <>
      <section className="relative isolate flex min-h-[min(42rem,80svh)] items-end overflow-hidden bg-black text-white">
        {/* Québec forest road, Pexels photograph 7682487. */}
        <img
          src={quebecRoad}
          alt=""
          width={1440}
          height={960}
          fetchPriority="high"
          // Paint with the text, not a frame later over the black backdrop.
          decoding="sync"
          className="absolute inset-0 -z-20 size-full object-cover grayscale"
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-black/60" />
        <div className="mx-auto w-full max-w-5xl px-5 py-12 md:py-20">
          <p className="mb-5 font-mono text-xs tracking-widest uppercase">
            {m.landing_region()}
          </p>
          <h1 className="max-w-3xl text-6xl leading-[0.98] font-semibold tracking-tighter text-balance md:text-8xl">
            {m.landing_title()}
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-pretty">
            {m.landing_intro()}
          </p>
          <Button
            asChild
            size="lg"
            className="mt-8 h-12 gap-4 bg-white px-5 text-sm text-black hover:bg-white/90"
          >
            <Link to="/map">
              {m.landing_find()}
              <IconArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </section>
      <div className="mx-auto grid max-w-5xl gap-x-10 px-5 py-4 sm:grid-cols-2">
        <Link
          to="/map"
          search={{ tab: 'trip' }}
          className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b py-6 outline-offset-4 sm:border-0"
        >
          <IconRoute aria-hidden />
          <span>
            <strong className="block">{m.trip_plan()}</strong>
            <span className="text-sm text-muted-foreground">
              {m.trip_intro()}
            </span>
          </span>
          <IconArrowUpRight className="size-4" aria-hidden />
        </Link>
        <Link
          to="/history"
          className="grid grid-cols-[auto_1fr_auto] items-center gap-4 py-6 outline-offset-4"
        >
          <IconChartLine aria-hidden />
          <span>
            <strong className="block">{m.price_history()}</strong>
            <span className="text-sm text-muted-foreground">
              {m.landing_history()}
            </span>
          </span>
          <IconArrowUpRight className="size-4" aria-hidden />
        </Link>
      </div>
    </>
  )
}
