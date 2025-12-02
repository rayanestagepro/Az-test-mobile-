const CACHE_NAME = 'chafik-studio-cache-v1';

// Install: Skip waiting to activate faster
self.addEventListener('install', event => {
  console.log('SW installing...');
  event.waitUntil(self.skipWaiting());
});

// Activate: Clean up old caches and claim clients
self.addEventListener('activate', event => {
  console.log('SW activating...');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      // Take control of all open clients immediately
      return self.clients.claim();
    })
  );
});

// Message: Listen for file list from the main page
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'CACHE_FILES') {
    const urlsToCache = event.data.urls;
    console.log('SW received files to cache:', urlsToCache);
    event.waitUntil(
      caches.open(CACHE_NAME).then(cache => {
        console.log('Caching new files...');
        // addAll will fail if any single request fails.
        // For robustness, you could cache one by one and log errors.
        return cache.addAll(urlsToCache)
            .then(() => console.log('All files cached successfully'))
            .catch(err => console.error('Failed to cache one or more files:', err));
      })
    );
  }
});

// Fetch: Serve from cache first, then network
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      // If found in cache, return it
      if (cachedResponse) {
        return cachedResponse;
      }

      // Not in cache, fetch from network
      return fetch(event.request).then(networkResponse => {
        
        // Check if we got a valid response (ignore non-basic, e.g., CDN requests)
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }

        // Clone the response because it's a stream and can only be consumed once
        const responseToCache = networkResponse.clone();

        // Cache the new response for next time
        caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, responseToCache);
        });

        // Return the network response
        return networkResponse;
      }).catch(error => {
          // Network fetch failed, which means we're offline and it wasn't in cache
          console.log('Network fetch failed for:', event.request.url);
          // You could return a generic offline fallback page/image here if you had one
      });
    })
  );
});