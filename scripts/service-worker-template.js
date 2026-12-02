const imageAssetPattern = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i;

function splitAssets(urls) {
  return urls.reduce(
    (assets, url) => {
      const destination = imageAssetPattern.test(new URL(url, 'https://assets.test').pathname)
        ? assets.imageUrls
        : assets.shellUrls;
      destination.push(url);
      return assets;
    },
    { imageUrls: [], shellUrls: [] }
  );
}

function createServiceWorkerSource({ cachePrefix, imageCacheName, imageUrls, shellCacheName, shellUrls }) {
  return `
const CACHE_PREFIX = ${JSON.stringify(cachePrefix)};
const SHELL_CACHE_NAME = ${JSON.stringify(shellCacheName)};
const IMAGE_CACHE_NAME = ${JSON.stringify(imageCacheName)};
const SHELL_URLS = ${JSON.stringify(shellUrls, null, 2)};
const IMAGE_URLS = ${JSON.stringify(imageUrls, null, 2)};
const IMAGE_ASSET_PATTERN = /\\.(?:avif|gif|jpe?g|png|svg|webp)$/i;
const pendingImageFetches = new Map();
let backgroundImageCachePromise;

function getImageRequestKey(request) {
  const requestUrl = typeof request === 'string' ? request : request.url;
  return new URL(requestUrl, self.location.origin).href;
}

function fetchImage(request) {
  const requestKey = getImageRequestKey(request);
  const pendingFetch = pendingImageFetches.get(requestKey);
  if (pendingFetch) {
    return pendingFetch.then((response) => response.clone());
  }

  const responsePromise = fetch(request);
  pendingImageFetches.set(requestKey, responsePromise);
  responsePromise.then(
    () => pendingImageFetches.delete(requestKey),
    () => pendingImageFetches.delete(requestKey)
  );
  return responsePromise;
}

function cacheImagesInBackground() {
  if (backgroundImageCachePromise) {
    return backgroundImageCachePromise;
  }

  backgroundImageCachePromise = (async () => {
    const cache = await caches.open(IMAGE_CACHE_NAME);
    for (let index = 0; index < IMAGE_URLS.length; index += 4) {
      const batch = IMAGE_URLS.slice(index, index + 4);
      await Promise.all(batch.map(async (url) => {
        if (await cache.match(url)) {
          return;
        }

        try {
          const response = await fetchImage(url);
          if (response && response.ok) {
            await cache.put(url, response.clone());
          }
        } catch (error) {
          console.warn('Unable to cache image for offline use:', url, error);
        }
      }));
    }
  })().finally(() => {
    backgroundImageCachePromise = undefined;
  });
  return backgroundImageCachePromise;
}

async function migrateAndPruneImageCache(previousCacheNames) {
  const imageCache = await caches.open(IMAGE_CACHE_NAME);

  for (const previousCacheName of previousCacheNames) {
    const previousCache = await caches.open(previousCacheName);
    for (const url of IMAGE_URLS) {
      if (await imageCache.match(url)) {
        continue;
      }
      const response = await previousCache.match(url);
      if (response) {
        await imageCache.put(url, response);
      }
    }
    await caches.delete(previousCacheName);
  }

  const currentImageUrls = new Set(IMAGE_URLS.map((url) => new URL(url, self.location.origin).href));
  const cachedRequests = await imageCache.keys();
  await Promise.all(cachedRequests
    .filter((request) => !currentImageUrls.has(request.url))
    .map((request) => imageCache.delete(request)));
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL_CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(async (cacheNames) => {
      const previousCacheNames = cacheNames.filter((cacheName) => {
        return cacheName.startsWith(CACHE_PREFIX) &&
          cacheName !== SHELL_CACHE_NAME &&
          cacheName !== IMAGE_CACHE_NAME;
      });
      await migrateAndPruneImageCache(previousCacheNames);
      await Promise.all(cacheNames
        .filter((cacheName) => {
          return cacheName.startsWith(CACHE_PREFIX + '-shell-') && cacheName !== SHELL_CACHE_NAME;
        })
        .map((cacheName) => caches.delete(cacheName)));
      await self.clients.claim();
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CACHE_IMAGES') {
    event.waitUntil(cacheImagesInBackground());
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            event.waitUntil(
              caches.open(SHELL_CACHE_NAME).then((cache) => cache.put('/index.html', response.clone()))
            );
          }
          return response;
        })
        .catch(() => caches.open(SHELL_CACHE_NAME).then((cache) => {
          return cache.match(request).then((match) => match || cache.match('/index.html'));
        }))
    );
    return;
  }

  if (request.destination === 'image' || IMAGE_ASSET_PATTERN.test(url.pathname)) {
    event.respondWith(
      caches.open(IMAGE_CACHE_NAME).then((cache) => cache.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetchImage(request).then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            event.waitUntil(cache.put(request, networkResponse.clone()));
          }
          return networkResponse;
        });
      }))
    );
    return;
  }

  event.respondWith(
    caches.open(SHELL_CACHE_NAME).then((cache) => cache.match(request).then((cachedResponse) => {
      return cachedResponse || fetch(request);
    }))
  );
});
`.trimStart();
}

module.exports = { createServiceWorkerSource, splitAssets };
