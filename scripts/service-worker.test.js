const assert = require('node:assert/strict');
const vm = require('node:vm');
const test = require('node:test');
const { createServiceWorkerSource, splitAssets } = require('./service-worker-template');

const workerOptions = {
  cachePrefix: 'photo-website',
  imageCacheName: 'photo-website-images-v1',
  imageUrls: ['/photos/640.webp', '/photos/full.jpg'],
  shellCacheName: 'photo-website-shell-test',
  shellUrls: ['/', '/index.html', '/app.js']
};

test('separates images from shell assets for deferred caching', () => {
  assert.deepEqual(splitAssets(['/index.html', '/app.js', '/photos/photo.webp', '/photos/photo.jpg', '/icon.png']), {
    imageUrls: ['/photos/photo.webp', '/photos/photo.jpg', '/icon.png'],
    shellUrls: ['/index.html', '/app.js']
  });
});

test('installs the shell first and caches image assets on a background message', async () => {
  const listeners = {};
  const fetchCalls = [];
  const cacheStores = new Map();
  const cacheKey = (request) => {
    const url = typeof request === 'string' ? request : request.url;
    return new URL(url, 'https://portfolio.test').href;
  };
  const caches = {
    async delete(name) {
      return cacheStores.delete(name);
    },
    async keys() {
      return Array.from(cacheStores.keys());
    },
    async open(name) {
      if (!cacheStores.has(name)) {
        const entries = new Map();
        cacheStores.set(name, {
          async addAll(urls) {
            for (const url of urls) {
              const response = await fetch(url);
              entries.set(cacheKey(url), response.clone());
            }
          },
          async delete(request) {
            return entries.delete(cacheKey(request));
          },
          async keys() {
            return Array.from(entries.keys()).map((url) => ({ url: new URL(url, 'https://portfolio.test').href }));
          },
          async match(request) {
            return entries.get(cacheKey(request));
          },
          async put(request, response) {
            entries.set(cacheKey(request), response);
          }
        });
      }
      return cacheStores.get(name);
    },
    async match(request) {
      for (const cache of cacheStores.values()) {
        const response = await cache.match(request);
        if (response) return response;
      }
      return undefined;
    }
  };
  const legacyCache = await caches.open('photo-website-legacy');
  await legacyCache.put('/photos/640.webp', {
    clone() {
      return this;
    },
    ok: true
  });

  const self = {
    addEventListener(type, listener) {
      listeners[type] = listener;
    },
    clients: { claim: async () => {} },
    location: { origin: 'https://portfolio.test' },
    skipWaiting() {}
  };
  const source = createServiceWorkerSource(workerOptions);
  const fetch = async (request) => {
    const url = typeof request === 'string' ? request : request.url;
    fetchCalls.push(url);
    return {
      clone() {
        return this;
      },
      ok: true,
      status: 200,
      url
    };
  };

  vm.runInNewContext(source, { caches, fetch, Promise, self, URL, console });

  let installPromise;
  listeners.install({
    waitUntil(promise) {
      installPromise = promise;
    }
  });
  await installPromise;

  const shellCache = await caches.open(workerOptions.shellCacheName);
  const imageCache = await caches.open(workerOptions.imageCacheName);
  assert.deepEqual(fetchCalls, workerOptions.shellUrls);
  assert.deepEqual(
    (await shellCache.keys()).map((request) => new URL(request.url).pathname),
    workerOptions.shellUrls
  );
  assert.deepEqual(await imageCache.keys(), []);

  let activationPromise;
  listeners.activate({
    waitUntil(promise) {
      activationPromise = promise;
    }
  });
  await activationPromise;
  assert.equal(cacheStores.has('photo-website-legacy'), false);
  assert.deepEqual(
    (await imageCache.keys()).map((request) => new URL(request.url).pathname),
    ['/photos/640.webp']
  );

  let messagePromise;
  listeners.message({
    data: { type: 'CACHE_IMAGES' },
    waitUntil(promise) {
      messagePromise = promise;
    }
  });
  await messagePromise;

  assert.deepEqual(fetchCalls.slice(workerOptions.shellUrls.length), ['/photos/full.jpg']);
  assert.deepEqual(
    (await imageCache.keys()).map((request) => new URL(request.url).pathname).sort(),
    workerOptions.imageUrls.slice().sort()
  );

  const previousFetchCount = fetchCalls.length;
  listeners.message({
    data: { type: 'CACHE_IMAGES' },
    waitUntil(promise) {
      messagePromise = promise;
    }
  });
  await messagePromise;
  assert.equal(fetchCalls.length, previousFetchCount);

  const imageRequest = {
    destination: 'image',
    method: 'GET',
    mode: 'no-cors',
    url: 'https://portfolio.test/photos/requested.webp'
  };
  let imageResponsePromise;
  let cacheWritePromise;
  listeners.fetch({
    request: imageRequest,
    respondWith(promise) {
      imageResponsePromise = promise;
    },
    waitUntil(promise) {
      cacheWritePromise = promise;
    }
  });
  assert.equal((await imageResponsePromise).ok, true);
  await cacheWritePromise;
  assert.equal(fetchCalls.at(-1), imageRequest.url);

  const runtimeFetchCount = fetchCalls.length;
  listeners.fetch({
    request: imageRequest,
    respondWith(promise) {
      imageResponsePromise = promise;
    },
    waitUntil() {}
  });
  assert.equal((await imageResponsePromise).ok, true);
  assert.equal(fetchCalls.length, runtimeFetchCount);
});
