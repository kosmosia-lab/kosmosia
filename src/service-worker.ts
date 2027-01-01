/**
 * Self-cleaning service worker: purges any stale offline cache left by an older build
 * and unregisters itself so browsers always fetch fresh hashed assets.
 */
interface Extendable extends Event { waitUntil(work: Promise<unknown>): void }
const worker = self as unknown as {
  skipWaiting(): Promise<void>
  registration: { unregister(): Promise<boolean> }
  addEventListener(type: 'install' | 'activate', heard: (e: Extendable) => void): void
}

worker.addEventListener('install', (e) => e.waitUntil(worker.skipWaiting()))
worker.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    .then(() => worker.registration.unregister())
    .catch(() => {}),
))
