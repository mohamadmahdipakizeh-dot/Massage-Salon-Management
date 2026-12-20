// A thin wrapper around the browser's notification feature (Phase 8.15).
// It keeps all browser-specific details in one place, so the rest of the app
// only asks "may I show a notification?" and "show this".
//
// Important limit: these notifications are made by the app itself, so they
// can be shown only while the app is open (also in the background). With the
// app fully closed nothing is shown. (Notifications that arrive with the app
// closed need a server; that is a separate, later phase.)

// 'unsupported' = this browser has no notification feature at all.
export type NotificationPermissionState =
  | 'unsupported'
  | 'default'
  | 'granted'
  | 'denied'

// What the browser currently allows:
//   default = the user has not been asked yet
//   granted = notifications are allowed
//   denied  = the user refused (only the browser settings can undo it)
export function getNotificationPermission(): NotificationPermissionState {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

// Asks the user for permission. Browsers accept this question only as the
// direct result of a tap or click, so call it from a button handler.
export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof Notification === 'undefined') return 'unsupported'

  try {
    return await Notification.requestPermission()
  } catch {
    // Some old browsers fail here; the current state is the best answer.
    return getNotificationPermission()
  }
}

export interface SystemNotificationOptions {
  title: string
  body: string
  // Notifications with the same tag replace each other, so one reminder never
  // appears twice.
  tag: string
}

// Shows a notification of the phone / computer. Returns true when it was
// shown, false when it was not allowed or failed (the caller still has the
// banner inside the app).
export async function showSystemNotification(
  options: SystemNotificationOptions,
): Promise<boolean> {
  if (getNotificationPermission() !== 'granted') return false

  const notificationOptions: NotificationOptions = {
    body: options.body,
    tag: options.tag,
    lang: 'fa',
    dir: 'rtl',
    icon: '/icons/pwa-192x192.png',
  }

  try {
    // Preferred way: through the service worker. Android Chrome does not
    // allow "new Notification(...)", only this way.
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration()
      if (registration) {
        await registration.showNotification(options.title, notificationOptions)
        return true
      }
    }

    // Fallback for desktop browsers, or when there is no service worker (for
    // example while developing with "npm run dev").
    new Notification(options.title, notificationOptions)
    return true
  } catch {
    return false
  }
}
