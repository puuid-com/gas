import { createFileRoute } from '@tanstack/react-router'
import { IphoneGuide } from '#/components/IphoneGuide'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/_site/privacy')({
  head: () => ({
    meta: [
      { title: `${m.privacy_title()} — ${m.app_name()}` },
      { name: 'description', content: m.privacy_intro() },
    ],
  }),
  component: Privacy,
})

function Privacy() {
  return (
    <IphoneGuide
      title={m.privacy_title()}
      intro={m.privacy_intro()}
      sections={[
        [m.privacy_device_title(), m.privacy_device_body()],
        [m.privacy_location_title(), m.privacy_location_body()],
        [m.privacy_alerts_title(), m.privacy_alerts_body()],
        [m.privacy_retention_title(), m.privacy_retention_body()],
        [m.privacy_services_title(), m.privacy_services_body()],
        [m.privacy_web_title(), m.privacy_web_body()],
        [m.privacy_web_maps_title(), m.privacy_web_maps_body()],
        [m.privacy_contact_title(), m.privacy_contact_body()],
      ]}
    />
  )
}
