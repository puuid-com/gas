import type { Notice } from './alerts'

export interface AppleKeys {
  APNS_TEAM?: string
  APNS_KID?: string
  APNS_KEY?: string
}
const encode = (data: string) =>
  btoa(data).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')

// One ES256 provider token per monitoring run, shared by every recipient.
export async function provider(keys: AppleKeys, now: number) {
  const header = encode(JSON.stringify({ alg: 'ES256', kid: keys.APNS_KID }))
  const claims = encode(JSON.stringify({ iss: keys.APNS_TEAM, iat: now }))
  const unsigned = header + '.' + claims
  const der = atob((keys.APNS_KEY ?? '').replace(/-----[^-]*-----|\s/g, ''))
  const key = await crypto.subtle.importKey(
    'pkcs8',
    Uint8Array.from(der, (c) => c.charCodeAt(0)),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(unsigned),
  )
  const jwt =
    unsigned + '.' + encode(String.fromCharCode(...new Uint8Array(signature)))
  return async (
    token: string,
    sandbox: boolean,
    notice: Notice,
    fuel: string,
  ) => {
    const host = sandbox ? 'api.sandbox.push.apple.com' : 'api.push.apple.com'
    const response = await fetch('https://' + host + '/3/device/' + token, {
      method: 'POST',
      // Workers on this compatibility date support manual or follow.
      // Never forward the device token or provider authorization to a redirect.
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: {
        authorization: 'bearer ' + jwt,
        'apns-topic': 'com.puuid.gas',
        'apns-push-type': 'alert',
        'apns-expiration': String(now + 900),
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        aps: {
          alert: { title: notice.title, body: notice.body },
          sound: 'default',
        },
        station: notice.station,
        fuel,
      }),
    })
    if (response.ok) return true
    if (response.status >= 300 && response.status < 400)
      throw new Error('APNs returned a redirect')
    const error = await response.json<{ reason?: string }>()
    if (
      response.status === 410 ||
      error.reason === 'BadDeviceToken' ||
      error.reason === 'DeviceTokenNotForTopic'
    )
      return false
    throw new Error('APNs delivery failed: ' + response.status)
  }
}
