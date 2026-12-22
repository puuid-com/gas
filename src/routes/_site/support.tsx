import { createFileRoute } from '@tanstack/react-router'
import { IphoneGuide } from '#/components/IphoneGuide'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/_site/support')({
  head: () => ({
    meta: [
      { title: `${m.support_title()} — ${m.app_name()}` },
      { name: 'description', content: m.support_intro() },
    ],
  }),
  component: Support,
})

function Support() {
  return (
    <IphoneGuide
      title={m.support_title()}
      intro={m.support_intro()}
      sections={[
        [m.support_favorites_title(), m.support_favorites_body()],
        [m.support_widgets_title(), m.support_widgets_body()],
        [m.support_stop_title(), m.support_stop_body()],
        [m.support_prices_title(), m.support_prices_body()],
      ]}
    />
  )
}
