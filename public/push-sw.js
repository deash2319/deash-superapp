// Shows the superapp's notifications (sender: src/lib/push). Plain JavaScript, because the phone
// loads this file as it is. Each mini-app registers it for its own address (`/aligner`), so it
// only handles notifications for that app's home-screen icon. Tests: src/lib/push/push-sw.test.ts

// iPhone turns off notifications for a web app that receives a push and shows nothing, so a
// message that cannot be read still shows this.
const FALLBACK = { title: 'Reminder', body: '' }

const readMessage = (event) => {
  try {
    const message = event.data ? event.data.json() : null
    return message && typeof message.title === 'string' ? message : FALLBACK
  } catch {
    return FALLBACK
  }
}

// Only paths inside this site open from a notification, never another address.
const targetUrl = (url) =>
  new URL(
    typeof url === 'string' && /^\/[^/]/.test(url) ? url : self.registration.scope,
    self.location.origin,
  ).href

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  const message = readMessage(event)
  event.waitUntil(
    self.registration.showNotification(message.title, {
      body: typeof message.body === 'string' ? message.body : '',
      tag: typeof message.tag === 'string' ? message.tag : undefined,
      data: { url: targetUrl(message.url) },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = targetUrl(new URL(event.notification.data?.url ?? '/', self.location.origin).pathname)
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => client.url.startsWith(self.registration.scope))
      if (!open) return self.clients.openWindow(url)
      return open.focus().then((focused) => (focused.navigate ? focused.navigate(url) : focused))
    }),
  )
})
