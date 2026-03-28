// only us 🖤 — Service Worker
const CACHE_NAME = 'onlyus-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/icon-192.png',
  '/icon-512.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=DM+Mono:wght@300;400&display=swap'
];

// Install — cache assets
self.addEventListener('install', (e) => {
  console.log('[SW] Installing...');
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        // Cache each asset individually to handle failures gracefully
        for (const asset of ASSETS) {
          try {
            await cache.add(asset);
            console.log(`[SW] Cached: ${asset}`);
          } catch (err) {
            console.log(`[SW] Failed to cache: ${asset}`, err);
          }
        }
        console.log('[SW] Installation complete');
      } catch (err) {
        console.error('[SW] Cache error:', err);
      }
    })
  );
  self.skipWaiting();
});

// Activate — clean old caches
self.addEventListener('activate', (e) => {
  console.log('[SW] Activating...');
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => {
            console.log(`[SW] Deleting old cache: ${key}`);
            return caches.delete(key);
          })
      );
    })
  );
  self.clients.claim();
});

// Fetch — serve from cache, fallback to network
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  
  // Skip Supabase API calls and storage — always go to network
  if (url.hostname.includes('supabase.co')) {
    console.log('[SW] Skipping cache for Supabase:', url.pathname);
    return;
  }
  
  // Skip non-GET requests
  if (e.request.method !== 'GET') {
    return;
  }
  
  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      // Return cached response if available
      if (cachedResponse) {
        console.log(`[SW] Serving from cache: ${url.pathname}`);
        return cachedResponse;
      }
      
      // Otherwise fetch from network
      console.log(`[SW] Fetching from network: ${url.pathname}`);
      return fetch(e.request)
        .then((networkResponse) => {
          // Only cache successful GET requests
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(e.request, responseToCache);
              console.log(`[SW] Cached new asset: ${url.pathname}`);
            });
          }
          return networkResponse;
        })
        .catch((error) => {
          console.log(`[SW] Network failed for: ${url.pathname}`, error);
          
          // Offline fallback — return cached index.html for document requests
          if (e.request.destination === 'document') {
            return caches.match('/index.html');
          }
          
          // For images, return a fallback or just reject
          if (e.request.destination === 'image') {
            // Return a simple placeholder or just let it fail
            return new Response('Image not available offline', {
              status: 404,
              statusText: 'Not Found',
              headers: { 'Content-Type': 'text/plain' }
            });
          }
          
          // For other requests, return error
          return new Response('Offline - content not available', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain' }
          });
        });
    })
  );
});

// Push notifications
self.addEventListener('push', (e) => {
  console.log('[SW] Push notification received');
  const data = e.data?.json() || {};
  
  const options = {
    body: data.body || 'You have a new message 🖤',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
    data: { 
      url: '/',
      messageId: data.messageId || null
    },
    actions: [
      {
        action: 'open',
        title: 'Open',
        icon: '/icon-192.png'
      },
      {
        action: 'close',
        title: 'Close',
        icon: '/icon-192.png'
      }
    ]
  };
  
  e.waitUntil(
    self.registration.showNotification(data.title || 'only us 🖤', options)
  );
});

// Notification click — open app
self.addEventListener('notificationclick', (e) => {
  console.log('[SW] Notification clicked:', e.action);
  e.notification.close();
  
  if (e.action === 'close') {
    return;
  }
  
  e.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then((clientList) => {
      // Check if there's already a window/tab open with our app
      for (const client of clientList) {
        if (client.url === '/' && 'focus' in client) {
          return client.focus();
        }
      }
      // If no window is open, open a new one
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});

// Background sync for failed message sends (optional)
self.addEventListener('sync', (e) => {
  console.log('[SW] Background sync:', e.tag);
  if (e.tag === 'sync-messages') {
    e.waitUntil(syncPendingMessages());
  }
});

async function syncPendingMessages() {
  // You can implement this to retry failed message sends
  console.log('[SW] Syncing pending messages...');
  // This would require IndexedDB or localStorage access in SW
  // For now, just log
  return Promise.resolve();
}