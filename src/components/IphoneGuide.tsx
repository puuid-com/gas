import { IconMail } from '@tabler/icons-react'
import { Card } from '#/components/Card'
import { PageTitle } from '#/components/layout/PageTitle'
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
    <article className="mx-auto grid max-w-3xl gap-4 px-4 pt-4 pb-12 sm:px-6 lg:pt-10">
      <PageTitle title={title}>
        <p className="max-w-prose text-lg leading-snug text-pretty">{intro}</p>
        <Button asChild>
          <a href={`mailto:${email}`}>
            <IconMail data-icon="inline-start" />
            {email}
          </a>
        </Button>
      </PageTitle>
      {sections.map(([heading, body]) => (
        <Card key={heading} title={heading} answer={body} />
      ))}
    </article>
  )
}
