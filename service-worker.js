'use strict';

/* =========================================
   LIFEOS | Progressive Web App
   Offline Support + Cache Management
   ========================================= */

const CACHE_PREFIX = 'lifeos-pwa-';
const CACHE_VERSION = 'v1.0.0';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

/*
  تمام مسیرها نسبت به محل نصب Service Worker
  ساخته می‌شوند تا روی GitHub Pages و هاست
  پوشه‌ای نیز درست کار کنند.
*/

const APP_BASE = new URL('./', self.registration.scope);

const PRECACHE_FILES = [
  '',
  'index.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png'
];

const PRECACHE_URLS = PRECACHE_FILES.map(
  file => new URL(file, APP_BASE).href
);


/* =========================================
   1. نصب و ذخیره فایل‌های اولیه
   ========================================= */

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await cache.addAll(PRECACHE_URLS);

      await self.skipWaiting();
    })()
  );
});


/* =========================================
   2. فعال‌سازی و پاک‌سازی نسخه‌های قدیمی
   ========================================= */

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames.map(cacheName => {
          if (
            cacheName.startsWith(CACHE_PREFIX) &&
            cacheName !== CACHE_NAME
          ) {
            return caches.delete(cacheName);
          }

          return Promise.resolve(false);
        })
      );

      await self.clients.claim();
    })()
  );
});


/* =========================================
   3. مدیریت درخواست‌ها و حالت آفلاین
   ========================================= */

self.addEventListener('fetch', event => {
  const request = event.request;

  // فقط درخواست‌های GET مدیریت می‌شوند.
  if (request.method !== 'GET') return;

  const requestURL = new URL(request.url);

  // درخواست‌های اینترنتی و خارج از دامنه برنامه نادیده گرفته می‌شوند.
  if (requestURL.origin !== self.location.origin) return;

  /*
    صفحات برنامه:
    ابتدا تلاش برای دریافت نسخه آنلاین،
    سپس استفاده از نسخه ذخیره‌شده در Cache.
  */

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        try {
          const networkResponse = await fetch(request);

          if (
            networkResponse &&
            networkResponse.ok &&
            networkResponse.type === 'basic'
          ) {
            await cache.put(request, networkResponse.clone());
          }

          return networkResponse;

        } catch (error) {
          const cachedPage = await cache.match(request);

          if (cachedPage) {
            return cachedPage;
          }

          const offlinePage = await cache.match(
            new URL('index.html', APP_BASE).href
          );

          if (offlinePage) {
            return offlinePage;
          }

          return new Response(
            'LIFEOS در حال حاضر آفلاین است. برای اولین بار باید برنامه را آنلاین باز کنید.',
            {
              status: 503,
              statusText: 'Service Unavailable',
              headers: {
                'Content-Type': 'text/plain; charset=utf-8'
              }
            }
          );
        }
      })()
    );

    return;
  }

  /*
    فایل‌های ثابت:
    ابتدا Cache بررسی می‌شود.
    در صورت نبود فایل، درخواست به شبکه فرستاده می‌شود.
    فایل‌های ناشناخته به Cache اضافه نمی‌شوند.
  */

  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(request);

      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(request);
    })()
  );
});


/* =========================================
   4. مدیریت پیام‌های احتمالی
   ========================================= */

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});