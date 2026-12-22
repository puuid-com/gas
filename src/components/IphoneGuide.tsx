import { Button } from '#/components/ui/button'

const email = 'olivierdeschenes9@gmail.com'

export function IphoneGuide({
  title,
  intro,
  sections,
}: {
  title: string
  intro: string
  sections: Array<[string, string]>
}) {
  return (
    <article className="mx-auto max-w-2xl px-4 py-14 md:py-20">
      <header className="grid justify-items-start gap-5 pb-10">
        <h1 className="text-4xl font-semibold tracking-tighter md:text-5xl">
          {title}
        </h1>
        <p className="leading-relaxed text-muted-foreground">{intro}</p>
        <Button asChild variant="outline">
          <a href={`mailto:${email}`}>{email}</a>
        </Button>
      </header>
      {sections.map(([heading, body]) => (
        <section key={heading} className="space-y-2 border-t py-7">
          <h2 className="text-lg font-semibold tracking-tight">{heading}</h2>
          <p className="leading-relaxed text-muted-foreground">{body}</p>
        </section>
      ))}
    </article>
  )
}
